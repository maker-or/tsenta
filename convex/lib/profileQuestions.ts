// What Tsenta needs before it can apply, as questions for the person. Tsenta names
// a missing field but not how to ask for it, so that is decided here.
import {
	type FormAnswers,
	type FormField,
	LPA,
	readAnswers,
	salaryField,
} from "../../src/lib/inline-form";
import { asRecords, asString } from "./parse";
import type { ProfileTool } from "./tsenta";

type Question = FormField & {
	/** Tsenta's names for it. The first is where the answer is saved. */
	fields: string[];
};
type Group = { id: string; title: string; questions: Question[] };

const yesNo = (field: string, label: string): Question => ({
	fields: [field],
	label,
	component: "yes_no",
});
const text = (
	field: string,
	label: string,
	more: Partial<Question> = {},
): Question => ({ fields: [field], label, component: "text", ...more });

const GROUPS: Group[] = [
	{
		id: "personal",
		title: "Your contact details",
		questions: [
			text("personalInformation.firstName", "First name"),
			text("personalInformation.middleName", "Middle name"),
			text("personalInformation.lastName", "Last name"),
			text("personalInformation.email", "Email", { component: "email" }),
			text("personalInformation.phone", "Phone number", {
				component: "phone",
				placeholder: "e.g. +1 415 555 0134",
			}),
			text("personalInformation.address", "Street address", {
				placeholder: "e.g. 123 Main St, Apt 4",
			}),
			text("personalInformation.city", "City"),
			text("personalInformation.state", "State or region"),
			text("personalInformation.zipCode", "ZIP or postal code", {
				placeholder: "e.g. 94107",
			}),
			text("personalInformation.country", "Country"),
		],
	},
	{
		id: "authorization",
		title: "Working in the US",
		questions: [
			yesNo(
				"workAuthorization.isAuthorizedToWork",
				"Are you legally allowed to work in the US?",
			),
			yesNo(
				"workAuthorization.needsSponsorship",
				"Will you need visa sponsorship, now or later?",
			),
		],
	},
	{
		id: "work",
		title: "How you want to work",
		questions: [
			yesNo("workPreferences.canWorkInPerson", "Can you work in person?"),
			yesNo("workPreferences.canRelocate", "Would you move for a job?"),
			yesNo(
				"workPreferences.hasTransportation",
				"Do you have a reliable way to get to work?",
			),
			yesNo(
				"workPreferences.hasAccommodations",
				"Do you need any workplace accommodations?",
			),
			{
				fields: [
					"workPreferences.noticePeriodDays",
					"workPreferences.canStartImmediately",
				],
				label: "How much notice do you need to give?",
				component: "number",
				unit: "days",
				whole: true,
				min: 0,
				max: 365,
				hint: "Enter 0 if you can start right away.",
			},
			{
				fields: ["workPreferences.expectedAnnualSalary"],
				...salaryField("What yearly salary do you expect?"),
			},
		],
	},
	{
		id: "background",
		title: "Background questions",
		questions: [
			yesNo(
				"backgroundCheck.hasWorkedForCompanyBefore",
				"Have you worked before at a company you’re applying to?",
			),
			yesNo(
				"backgroundCheck.hasGovernmentClearance",
				"Do you hold an active government security clearance?",
			),
			yesNo(
				"backgroundCheck.hasGovernmentTies",
				"Do you have family or financial ties to a government?",
			),
		],
	},
];

const asField = ({ fields: _, ...field }: Question): FormField => field;

/**
 * The questions still to answer, a few at a time. `unknown` holds what Tsenta
 * asked for that the app can't: those are answered on Tsenta.
 */
export function questionsFor(missing: unknown, askAuthorization: boolean) {
	const entries = asRecords(missing);
	const names = entries.map((entry) => asString(entry.field) ?? "");
	const needed = ({ fields }: Question) =>
		fields.some((field) =>
			// Tsenta may name one answer, or the whole section it is in.
			names.some((name) => name === field || name === field.split(".")[0]),
		) ||
		(askAuthorization && fields[0].startsWith("workAuthorization."));
	const groups = GROUPS.map(({ id, title, questions }) => ({
		id,
		title,
		fields: questions.filter(needed).map(asField),
	})).filter((group) => group.fields.length > 0);
	const known = GROUPS.flatMap(({ questions }) =>
		questions.flatMap(({ fields }) => fields),
	);
	const unknown = entries
		.filter(({ field }) => {
			const name = asString(field) ?? "";
			return !known.some(
				(item) => item === name || item.startsWith(`${name}.`),
			);
		})
		.map((entry) => asString(entry.label) ?? "a detail");
	return { groups, unknown };
}

/** Where a group's answers go in Tsenta. Null when they aren't valid. */
export function savesFor(
	groupId: string,
	labels: string[],
	text: string,
): { tool: ProfileTool; input: Record<string, unknown> } | null {
	const group = GROUPS.find(({ id }) => id === groupId);
	const questions = group?.questions.filter(({ label }) =>
		labels.includes(label),
	);
	if (!questions?.length || questions.length !== labels.length) return null;
	const answers: FormAnswers | null = readAnswers(questions.map(asField), text);
	if (!answers) return null;
	const sections: Record<string, Record<string, unknown>> = {};
	for (const { fields, label, unit } of questions) {
		const [section, name] = fields[0].split(".");
		const answer = answers[label];
		sections[section] ??= {};
		sections[section][name] =
			unit === LPA
				? `${answer} ${LPA}`
				: typeof answer === "string"
					? answer.trim()
					: answer;
		if (name === "noticePeriodDays") {
			sections[section].canStartImmediately = answer === 0;
		}
	}
	if (sections.personalInformation) {
		return { tool: "set-personal-info", input: sections.personalInformation };
	}
	if (sections.workAuthorization) {
		return {
			tool: "set-work-authorization",
			input: { countryCode: "US", ...sections.workAuthorization },
		};
	}
	return { tool: "set-application-preferences", input: sections };
}
