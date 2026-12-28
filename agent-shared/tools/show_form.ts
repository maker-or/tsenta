import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import {
	FORM_COMPONENTS,
	formatAnswer,
	readAnswers,
	SKIP_FORM,
} from "../../src/lib/inline-form";

const NEEDS_OPTIONS = ["radio", "select", "combobox", "checkboxes"];

const field = z
	.object({
		label: z
			.string()
			.min(1)
			.max(160)
			.describe("The question, as the person reads it. Different for each field."),
		component: z
			.enum(FORM_COMPONENTS)
			.describe("How it is answered. Pick it with the guide in the tool description."),
		hint: z
			.string()
			.max(200)
			.optional()
			.describe("One short line under the field. Most questions need none. Never repeat the placeholder or the question."),
		placeholder: z
			.string()
			.max(80)
			.optional()
			.describe('An example of the format, starting with "e.g.", like "e.g. 94107". Never a guess at the answer.'),
		optional: z
			.boolean()
			.optional()
			.describe("true if the person may leave it empty."),
		options: z
			.array(z.string().min(1).max(120))
			.min(2)
			.max(100)
			.optional()
			.describe("Required for radio, select, combobox and checkboxes. No other component takes them."),
		multiple: z.boolean().optional().describe("combobox: several can be picked."),
		allowOther: z
			.boolean()
			.optional()
			.describe("combobox: the person can add one that isn't in the list."),
		min: z.number().optional().describe("number, money, slider. Required for slider."),
		max: z.number().optional().describe("number, money, slider. Required for slider."),
		step: z.number().positive().optional().describe("number, slider."),
		unit: z
			.string()
			.max(40)
			.optional()
			.describe('number, money, slider: "days", "miles", "USD per year". Required for money.'),
		withTime: z.boolean().optional().describe("date: also ask for a time."),
	})
	.superRefine((value, ctx) => {
		const { component, options, min, max } = value;
		const fail = (message: string) => ctx.addIssue({ code: "custom", message });
		if (NEEDS_OPTIONS.includes(component)) {
			if (!options) fail(`${component} needs options.`);
			else if (new Set(options).size !== options.length) {
				fail("Every option must be different.");
			}
		}
		if (component === "slider" && (min === undefined || max === undefined)) {
			fail("slider needs min and max.");
		}
		if (min !== undefined && max !== undefined && min >= max) {
			fail("min must be below max.");
		}
		if (component === "money" && !value.unit) {
			fail('money needs a unit, like "USD per year".');
		}
	});

const showForm = defineWorkflowTool({
	description: `Ask the person for details with a short form in the chat, and wait for their answers. Use it when you need something only they can tell you. Put everything you need now in one form.

Pick the component that fits the answer:
- text: a short answer. Street address, ZIP or postal code, school, job title. A ZIP code is text, not a number: it can start with 0. Not for cities or skills: use combobox.
- textarea: more than one line. "Why this company?", anything to add.
- email, phone, link: exactly those. link is for LinkedIn, GitHub or a portfolio.
- number: an exact count, with + and - buttons. Years of experience, notice period in days.
- money: an hourly rate or another amount. Put the currency and period in unit.
- a yearly salary, current or expected: for jobs in India, number with unit "LPA", min 0 and max 999, so 12 clearly means ₹12 lakh a year. Anywhere else, money with its currency, like unit "USD per year".
- slider: a rough amount in a known range, when exact doesn't matter. Miles they'd commute, percent of travel.
- yes_no: a question that needs a clear yes or no. Work authorization, visa sponsorship, relocation. Nothing is chosen for them.
- switch: a preference that is fine to leave off. Only remote jobs. Never for facts or legal questions.
- radio: one of 2 to 5 options worth seeing at once. Remote, hybrid or on-site.
- select: one of 6 to 15 fixed options. Visa type, state.
- combobox: a long list, or one they may add to. For a city or country, always: list 10 or so likely ones and set allowOther. For skills, always: list likely ones and set multiple and allowOther.
- checkboxes: any of 2 to 8 options. Kinds of work they'd accept.
- date: a day. Earliest start date. Set withTime for an interview slot.
If none of these is an exact match, use the closest. When unsure, use text.`,
	label: { start: () => "Asking for details" },
	inputSchema: z.object({
		fields: z
			.array(field)
			.min(1)
			.max(8)
			.refine(
				(fields) => new Set(fields.map((f) => f.label)).size === fields.length,
				"Every label must be different.",
			),
	}),
	async execute({ fields }, ctx) {
		"use workflow";
		const answer = await ctx.ask({
			prompt: fields.map((f) => f.label).join("\n"),
			display: "text",
			options: [{ id: SKIP_FORM, label: "Skip" }],
			allowFreeform: true,
		});
		if (answer.status !== "answered") return { status: answer.status };
		if (answer.optionId === SKIP_FORM) return { status: "skipped" };
		const answers = readAnswers(fields, answer.text);
		// Not the form: they typed a message instead.
		if (!answers) return { status: "replied", reply: answer.text ?? "" };
		return {
			status: "answered",
			answers: fields.flatMap((f) => {
				const value = answers[f.label];
				return value === undefined
					? [{ question: f.label, answer: "Left empty" }]
					: [{ question: f.label, answer: formatAnswer(f, value) }];
			}),
		};
	},
});

export default showForm;
