// The employer's form Tsenta filled in, as fields the app can draw. Kinds seen in
// real forms: text, textarea, email, phone, date, single_select and checkbox. Tsenta
// doesn't publish the full list, so the control follows from the options and the
// value first, and from the kind's name only after that.
import {
	anySalary,
	type FormAnswer,
	type FormField,
	isEmpty,
	LPA,
	readAnswers,
	salaryField,
	withHttps,
} from "../../src/lib/inline-form";
import { asRecords, asString, asText } from "./parse";

type Raw = Record<string, unknown>;
export type FilledField = FormField & { initial?: FormAnswer };

type Editable = {
	id: string;
	field: FilledField;
	options: { label: string; value: string }[];
	/** Turns the answer into the text the employer's form takes. */
	write?: (answer: FormAnswer) => string;
};

const MONTHS = "January February March April May June July August September October November December".split(" ");

/**
 * Plain text fields that really ask for a date or a salary. The person gets the
 * right control, and the form still gets text that reads only one way.
 */
function betterControl(id: string, label: string, value: string) {
	if (
		/\b(salary|ctc|compensation)\b/i.test(label) &&
		// The employer already says which unit it wants, or asks something else.
		!/[$€£₹]|\b(usd|inr|eur|gbp|lpa|lakhs?|lacs?|hour|hourly|month|monthly|currency|why|reason)\b/i.test(
			label,
		)
	) {
		const lakhs = /^(\d+(?:\.\d+)?) ?LPA$/i.exec(value)?.[1];
		// CTC is what Indian employers call it. Any other salary can be in any
		// currency, and a field for an amount takes only the number.
		if (!lakhs && !/\bctc\b/i.test(label)) {
			return value || /amount/i.test(id)
				? null
				: { field: { label, ...anySalary }, initial: undefined };
		}
		if (value && !lakhs) return null;
		return {
			field: salaryField(label),
			initial: lakhs ? Number(lakhs) : undefined,
			write: (answer: FormAnswer) =>
				// An amount is a number in full: 12 would be sent as ₹12.
				/amount/i.test(id)
					? String(Math.round(Number(answer) * 100_000))
					: `${answer} ${LPA}`,
		};
	}
	if (
		!value &&
		/\b(date|joining|when (can|could|would) you (start|join)|available from|earliest start)\b/i.test(
			label,
		) &&
		!/\b(days?|weeks?|months?|notice|dates|location|bonus|up.to.date)\b/i.test(
			label,
		)
	) {
		return {
			field: { label, component: "date" as const },
			initial: undefined,
			write: (answer: FormAnswer) => {
				const [year, month, day] = String(answer).split("-").map(Number);
				return `${day} ${MONTHS[month - 1]} ${year}`;
			},
		};
	}
	return null;
}

/**
 * What a text field is for, so a phone shows the right keyboard. Only that: a check here
 * could refuse an answer the employer takes, like "N/A". A question in a whole sentence
 * may want words, and the keyboard for links has no space bar.
 */
function keyboardFor(
	kind: string,
	id: string,
	label: string,
	value: string,
): FormField["keyboard"] {
	if (/email/.test(kind)) return "email";
	if (/phone|^tel$/.test(kind)) return "phone";
	if (/\burl\b|link|website/.test(kind)) return "link";
	// A salary is only a number once the currency is known: the number pad has no letters.
	if (
		/\b(salary|ctc|compensation)\b/i.test(label) &&
		!/\b(why|reason|range|currency|explain|describe|breakdown)\b|^(are|is|do|does|would|will|can)\b/i.test(
			label,
		) &&
		(value
			? /^\d+(\.\d+)?$/.test(value)
			: /amount/i.test(id) ||
				/[$€£₹]|\b(usd|inr|eur|gbp|lpa|lakhs?|lacs?)\b/i.test(label))
	) {
		return "number";
	}
	if (label.length > 40 || label.includes("?")) return undefined;
	if (/\be-?mail\b/i.test(label)) return "email";
	if (/\b(phone|mobile|telephone)( number)?\W*$/i.test(label)) return "phone";
	if (/\b(linkedin|github|portfolio|website|url)\b/i.test(label)) return "link";
	return undefined;
}

function optionsOf(raw: Raw) {
	const seen = new Set<string>();
	return asRecords(raw.options).flatMap((option) => {
		const value = asText(option.value);
		const label = asText(option.label) ?? value;
		if (!value || !label || seen.has(label)) return [];
		seen.add(label);
		return [{ label, value }];
	});
}

function controlFor(
	kind: string,
	raw: Raw,
	labels: string[],
): Pick<FormField, "component" | "options" | "multiple"> {
	const several = Array.isArray(raw.value) || /multi/.test(kind);
	if (labels.length > 0) {
		if (several) {
			return labels.length > 8
				? { component: "combobox", options: labels, multiple: true }
				: { component: "checkboxes", options: labels };
		}
		if (labels.length <= 4) return { component: "radio", options: labels };
		return {
			component: labels.length > 15 ? "combobox" : "select",
			options: labels,
		};
	}
	if (typeof raw.value === "boolean" || /checkbox|bool/.test(kind)) {
		return { component: raw.required === true ? "yes_no" : "switch" };
	}
	const value = asText(raw.value) ?? "";
	if (/date/.test(kind) && /^(\d{4}-\d\d-\d\d)?$/.test(value)) {
		return { component: "date" };
	}
	if (/number|numeric|integer/.test(kind) && /^\d*$/.test(value)) {
		return { component: "number" };
	}
	return {
		component:
			/area|long|paragraph/.test(kind) || value.length > 80
				? "textarea"
				: "text",
	};
}

/** "a file for “Please upload your references”" */
const fileFor = (question: string) =>
	`a file for “${question.replace(/[\s:.*]+$/, "")}”`;

/**
 * Whether a question's answer is a file. Tsenta takes no files from an app. Some forms
 * call an upload plain text, so then the question's own words tell.
 */
const wantsFile = (kind: string, question: string, raw: Raw) =>
	/file|upload|attach/.test(kind) ||
	(/^(text|textarea)?$/.test(kind) &&
		!raw.value &&
		/^(please )?(upload|attach)\b/i.test(question) &&
		!/\b(link|url|paste)\b/i.test(question));

export function readForm(review: Raw) {
	const editableIds = new Set(
		Array.isArray(review.editableFieldIds) ? review.editableFieldIds : [],
	);
	const missing = new Map(
		asRecords(review.requiredUnanswered).map((item) => [
			asString(item.key) ?? asString(item.fieldId),
			item,
		]),
	);
	const labels = new Set<string>();
	const editable: Editable[] = [];
	const fixed: { label: string; value: string }[] = [];
	for (const raw of asRecords(review.fields)) {
		const id = asString(raw.fieldId);
		const question = asString(raw.label);
		if (!id || !question) continue;
		const context = asString(missing.get(id)?.context);
		const base = context ? `${question} (${context})` : question;
		// Answers are kept by question, so two alike need telling apart.
		let label = base;
		for (let copy = 2; labels.has(label); copy++) label = `${base} (${copy})`;
		labels.add(label);
		const kind = (asString(raw.kind) ?? "").toLowerCase();
		if (wantsFile(kind, question, raw)) {
			const { value } = raw;
			const added = Array.isArray(value) ? value.length > 0 : Boolean(value);
			if (added) {
				missing.delete(id);
				fixed.push({
					label,
					value: asText(raw.display) ?? asText(value) ?? "Added",
				});
			} else if (raw.required === true || missing.has(id)) {
				missing.set(id, { label: fileFor(question) });
			}
			continue;
		}
		if (raw.editable !== true || !editableIds.has(id)) {
			const value = asText(raw.display) ?? asText(raw.value);
			if (value) fixed.push({ label, value });
			continue;
		}
		missing.delete(id);
		const options = optionsOf(raw);
		const control = controlFor(
			kind,
			raw,
			options.map((option) => option.label),
		);
		const better =
			control.component === "text"
				? betterControl(id, label, asText(raw.value) ?? "")
				: null;
		if (better) {
			editable.push({
				id,
				options,
				write: better.write,
				field: {
					...better.field,
					...(raw.required !== true && { optional: true }),
					...(better.initial !== undefined && { initial: better.initial }),
				},
			});
			continue;
		}
		const numeric = control.component === "number";
		const keyboard =
			control.component === "text"
				? keyboardFor(kind, id, question, asText(raw.value) ?? "")
				: undefined;
		const labelOf = (value: unknown) =>
			options.find((option) => option.value === asText(value))?.label;
		let initial: FormAnswer | undefined;
		if (Array.isArray(raw.value)) {
			initial = raw.value.map(labelOf).filter((item) => item !== undefined);
		} else if (options.length) initial = labelOf(raw.value);
		else if (typeof raw.value === "boolean") {
			// An unticked box that must be ticked is a question not answered yet.
			initial =
				raw.value || control.component === "switch" ? raw.value : undefined;
		} else {
			const value = asText(raw.value);
			initial = value === null ? undefined : numeric ? Number(value) : value;
		}
		editable.push({
			id,
			options,
			...(keyboard === "link" && {
				write: (answer: FormAnswer) => withHttps(String(answer).trim()),
			}),
			field: {
				label,
				...control,
				...(keyboard && { keyboard }),
				...(raw.required !== true && { optional: true }),
				...(initial !== undefined && !isEmpty(initial) && { initial }),
			},
		});
	}
	return {
		editable,
		fixed,
		/** Needed, but not something the app can fill in. */
		blocked: [...missing.values()].map(
			(item) => asString(item.label) ?? "A required answer",
		),
	};
}

/** Only the answers the person changed, by Tsenta's ids. Null if not valid. */
export function editsFor(editable: Editable[], text: string) {
	const answers = readAnswers(
		editable.map(({ field }) => field),
		text,
	);
	if (!answers) return null;
	const edits: Record<string, string | string[] | boolean> = {};
	for (const { id, field, options, write } of editable) {
		const answer = answers[field.label];
		if (JSON.stringify(answer) === JSON.stringify(field.initial)) continue;
		const valueOf = (label: string) =>
			options.find((option) => option.label === label)?.value ?? label;
		if (answer === undefined) {
			edits[id] = Array.isArray(field.initial) ? [] : "";
		} else if (write) edits[id] = write(answer);
		else if (Array.isArray(answer)) edits[id] = answer.map(valueOf);
		else if (typeof answer === "boolean") edits[id] = answer;
		else edits[id] = valueOf(String(answer).trim());
	}
	return edits;
}
