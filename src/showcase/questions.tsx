import { useMemo, useState } from "react";
import { QuestionSteps, UnsentAnswers } from "@/components/question-steps";
import {
	type FormAnswers,
	type FormField,
	formatAnswer,
	salaryField,
} from "@/lib/inline-form";
import { defineEntry, Finished, type Named } from "@/showcase/entry";

const CITIES = ["Austin, TX", "New York, NY", "Oakland, CA", "Remote"];
/** One question for each look the card has. Kinds that look the same share one. */
const SAMPLES = {
	radio: {
		label: "Which city suits you best?",
		component: "radio",
		options: CITIES,
	},
	checkboxes: {
		label: "Which cities would you work in?",
		component: "checkboxes",
		options: CITIES,
	},
	combobox: {
		label: "Where do you live?",
		component: "combobox",
		options: CITIES,
		allowOther: true,
	},
	text: {
		label: "What is your street address?",
		component: "text",
		placeholder: "e.g. 1 Main St",
	},
	textarea: { label: "Why do you want this job?", component: "textarea" },
	date: { label: "When can you start?", component: "date" },
} satisfies Partial<Record<FormField["component"], FormField>>;
type Look = keyof typeof SAMPLES;

const LOOKS: Record<Look, Named> = {
	radio: ["Choose one", "You pick a single answer from a list."],
	checkboxes: ["Choose several", "You pick as many answers as you like."],
	combobox: [
		"Choose or type",
		"You pick from a list, or write your own if it isn’t there.",
	],
	text: ["Short answer", "You type a few words on one line."],
	textarea: ["Long answer", "You write a few sentences in a bigger box."],
	date: ["Date", "You pick a day from a calendar."],
};

/** What else is asked with the same card. */
const ALSO: Partial<Record<string, string>> = {
	radio: "Same for yes or no",
	text: "Same for email, phone, link, number, money and range",
};

const FOLLOWING: FormField[] = [
	{
		label: "Are you legally allowed to work in the US?",
		component: "yes_no",
	},
	SAMPLES.date,
	salaryField("What yearly salary do you expect?"),
	SAMPLES.text,
];

type QuestionValues = {
	state: Look | "unsent";
	optional: boolean;
	longText: boolean;
};

export const questions = defineEntry<QuestionValues>({
	id: "questions",
	name: "Questions",
	widths: { desktop: 520, phone: 342 },
	topics: [
		{ name: "Kinds of question", states: LOOKS },
		{
			name: "After answering",
			states: {
				unsent: [
					"Answers didn’t send",
					"Your answers didn’t reach us. They are kept, so you can send them again.",
				],
			},
		},
	],
	start: { state: "radio", optional: false, longText: false },
	longText: ({ state }) => state !== "unsent",
	details: ({ state }) =>
		state === "unsent"
			? []
			: [
					...(ALSO[state] ? [{ key: "also", note: ALSO[state] }] : []),
					{
						key: "optional",
						label: "First one is optional",
						means:
							"The first question gets its own Skip button, so you can leave it out.",
					},
				],
	Demo({ values, restart }) {
		const [done, setDone] = useState<FormAnswers | "skipped" | "sent" | null>(
			null,
		);
		const [unsent, setUnsent] = useState(values.state === "unsent");
		const fields = useMemo(() => {
			const first: FormField = {
				...SAMPLES[values.state === "unsent" ? "radio" : values.state],
			};
			first.optional = values.optional;
			if (values.longText) {
				first.label = `${first.label} Answer for the role you are applying to now, not for the one you have today, and include anything the employer should know before they call you`;
				first.options = first.options?.map(
					(option) =>
						`${option}, including the surrounding towns and any travel between the offices there`,
				);
			}
			return [
				first,
				...FOLLOWING.filter(({ label }) => label !== first.label),
			].slice(0, 3);
		}, [values.state, values.optional, values.longText]);

		if (unsent) {
			return (
				<UnsentAnswers
					problem="That didn’t send. Your answers are still here."
					onRetry={() => {
						setUnsent(false);
						setDone("sent");
					}}
					onChange={() => setUnsent(false)}
				/>
			);
		}
		if (done) {
			const given = typeof done === "string" ? [] : Object.entries(done);
			return (
				<Finished restart={restart}>
					{done === "skipped" ? (
						"Skipped. Mochi carries on without the answers."
					) : done === "sent" ? (
						"Sent. Mochi carries on with your answers."
					) : (
						<dl className="flex flex-col gap-2">
							{given.map(([label, answer]) => {
								const field = fields.find((item) => item.label === label);
								return (
									<div key={label}>
										<dt>{label}</dt>
										<dd className="text-foreground">
											{field && formatAnswer(field, answer)}
										</dd>
									</div>
								);
							})}
						</dl>
					)}
				</Finished>
			);
		}
		return (
			<QuestionSteps
				keepAs="components"
				fields={fields}
				skipLabel="Skip"
				onSkip={() => setDone("skipped")}
				onComplete={setDone}
			/>
		);
	},
});
