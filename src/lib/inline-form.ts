// The form Mochi can show in the chat, shared by the agent's tool, which checks
// the answers, and the browser, which draws the fields.

export const FORM_COMPONENTS = [
	"text",
	"textarea",
	"email",
	"phone",
	"link",
	"number",
	"money",
	"slider",
	"yes_no",
	"switch",
	"radio",
	"select",
	"combobox",
	"checkboxes",
	"date",
] as const;

export type FormField = {
	/** The question. Unique within a form: answers are keyed by it. */
	label: string;
	component: (typeof FORM_COMPONENTS)[number];
	hint?: string;
	placeholder?: string;
	optional?: boolean;
	options?: string[];
	/** combobox: pick several. */
	multiple?: boolean;
	/** combobox: accept something that isn't in the list. */
	allowOther?: boolean;
	min?: number;
	max?: number;
	step?: number;
	unit?: string;
	/** number: no part of one, like half a day. */
	whole?: boolean;
	/** date: ask for a time too. */
	withTime?: boolean;
	/** text: which keyboard a phone shows. Any text is still an answer. */
	keyboard?: "email" | "phone" | "link" | "number";
};

export type FormAnswer = string | string[] | number | boolean;
export type FormAnswers = Record<string, FormAnswer>;

/** Lakhs of rupees a year. Always shown, so 12 can't be read as ₹12. */
export const LPA = "LPA";

export const salaryField = (label: string): FormField => ({
	label,
	component: "number",
	unit: LPA,
	min: 0,
	max: 999,
	placeholder: "e.g. 12 for ₹12 lakh a year",
});

/** A salary that could be in any currency, so the answer has to name it. */
export const anySalary = {
	component: "text",
	hint: "Say the currency too.",
	placeholder: "e.g. $120,000 or 12 LPA",
} as const;

/** Which keyboard a phone opens for a typed answer (`inputmode`). None: the usual one. */
export function phoneKeyboard({ component, keyboard, whole, min }: FormField) {
	switch (component === "text" ? keyboard : component) {
		case "email":
			return "email";
		case "phone":
			return "tel";
		case "link":
			return "url";
		case "number":
		case "money":
		case "slider":
			// The number pad has no minus on an iPhone.
			if (min !== undefined && min < 0) return undefined;
			return whole ? "numeric" : "decimal";
		default:
			return undefined;
	}
}

/** The id of the answer that leaves the form unfilled. */
export const SKIP_FORM = "skip";

const TEXT_LIMIT = 4000;

/** Fields whose control always shows a value, so what shows is the answer. */
export function startingAnswer(field: FormField): FormAnswer | undefined {
	if (field.component === "switch") return false;
	if (field.component === "slider") {
		const { min = 0, max = 100, step = 1 } = field;
		return Math.min(max, min + Math.round((max - min) / 2 / step) * step);
	}
	return undefined;
}

export function isEmpty(value: FormAnswer | undefined) {
	return (
		value === undefined ||
		(typeof value === "string" && value.trim() === "") ||
		(Array.isArray(value) && value.length === 0)
	);
}

function isRealDate(value: string, withTime = false) {
	const match = /^(\d{4})-(\d\d)-(\d\d)(?:T([01]\d|2[0-3]):[0-5]\d)?$/.exec(
		value,
	);
	if (!match || (match[4] !== undefined) !== withTime) return false;
	const [year, month, day] = match.slice(1, 4).map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function numberProblem({ min, max, unit, whole }: FormField, value: number) {
	if (!Number.isFinite(value)) return "Enter a number.";
	if (whole && !Number.isInteger(value)) return "Enter a whole number.";
	if (unit === LPA && max !== undefined && value > max) {
		return "Enter it in lakhs, like 12 for ₹12,00,000 a year.";
	}
	if (min !== undefined && value < min) {
		return `Enter ${min.toLocaleString("en-US")} or more.`;
	}
	if (max !== undefined && value > max) {
		return `Enter ${max.toLocaleString("en-US")} or less.`;
	}
}

/** "linkedin.com/in/sam" with the https:// that forms want. Other words stay as typed. */
export const withHttps = (text: string) =>
	/^[a-z\d-]+(\.[a-z\d-]+)*\.[a-z]{2,}([/?#]\S*)?$/i.test(text.trim())
		? `https://${text.trim()}`
		: text;

/** What is wrong with an answer, in words for the person. */
export function answerProblem(
	field: FormField,
	value: FormAnswer | undefined,
): string | undefined {
	const { component, options = [] } = field;
	if (value === undefined || isEmpty(value)) {
		if (field.optional) return;
		return options.length > 0 || component === "yes_no"
			? "Choose an answer."
			: "This is needed.";
	}
	switch (component) {
		case "number":
		case "money":
		case "slider":
			return typeof value === "number"
				? numberProblem(field, value)
				: "Enter a number.";
		case "yes_no":
		case "switch":
			return typeof value === "boolean" ? undefined : "Choose an answer.";
		case "radio":
		case "select":
		case "checkboxes":
		case "combobox": {
			const several =
				component === "checkboxes" || (component === "combobox" && field.multiple);
			if (Array.isArray(value) !== Boolean(several)) return "Choose an answer.";
			const other = component === "combobox" && field.allowOther;
			const known = [value].flat().every(
				(item) =>
					typeof item === "string" &&
					(options.includes(item) || (other && item.length <= 200)),
			);
			return known ? undefined : "Choose from the list.";
		}
	}
	if (typeof value !== "string") return "Enter some text.";
	if (value.length > TEXT_LIMIT) return "That’s too long.";
	switch (component) {
		case "email":
			return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
				? undefined
				: "Enter an email like name@example.com.";
		case "phone":
			return /^[+\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 7
				? undefined
				: "Enter a full phone number.";
		case "link":
			return /^https?:\/\/[^\s/]+\.[^\s]+$/.test(value.trim())
				? undefined
				: "Enter a full link, starting with https://.";
		case "date":
			return isRealDate(value, field.withTime)
				? undefined
				: field.withTime
					? "Choose a date and a time."
					: "Choose a date.";
	}
}

/** Reads a submitted form. Null when the text isn't a valid one for these fields. */
export function readAnswers(
	fields: FormField[],
	text: string | undefined,
): FormAnswers | null {
	let data: unknown;
	try {
		data = JSON.parse(text ?? "");
	} catch {
		return null;
	}
	if (typeof data !== "object" || data === null || Array.isArray(data)) {
		return null;
	}
	const given = new Map(Object.entries(data as FormAnswers));
	const answers: FormAnswers = {};
	for (const field of fields) {
		const value = given.get(field.label);
		if (answerProblem(field, value)) return null;
		if (value !== undefined && !isEmpty(value)) answers[field.label] = value;
	}
	return answers;
}

/** An answer in words, for the chat and for Mochi. */
export function formatAnswer(field: FormField, value: FormAnswer): string {
	if (typeof value === "boolean") return value ? "Yes" : "No";
	if (typeof value === "number") {
		const number = value.toLocaleString("en-US");
		return field.unit ? `${number} ${field.unit}` : number;
	}
	if (Array.isArray(value)) return value.join(", ");
	return field.component === "date" ? value.replace("T", " ") : value.trim();
}
