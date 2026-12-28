import {
	createContext,
	useContext,
	useEffect,
	useId,
	useMemo,
	useState,
} from "react";
import { DateInput } from "@/components/inline-form";
import { SessionContext } from "@/components/session";
import {
	type AskUserAnswer,
	type AskUserQuestion,
	AskUserQuestions,
} from "@/components/ui/ask-user-questions";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import {
	answerProblem,
	type FormAnswer,
	type FormAnswers,
	type FormField,
	isEmpty,
	phoneKeyboard,
} from "@/lib/inline-form";
import { keep, readKept } from "@/lib/kept";
import { useShape } from "@/lib/shape-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

/** More than this and typing the answer is quicker than looking for it. */
const MAX_ROWS = 8;
const YES_NO = ["Yes", "No"];

function rowsOf({ component, options = [] }: FormField) {
	if (component === "yes_no" || component === "switch") return YES_NO;
	return options.length <= MAX_ROWS ? options : [];
}

const takesSeveral = ({ component, multiple }: FormField) =>
	component === "checkboxes" || multiple === true;

function readNumber(text: string) {
	const match = /^(-?\d+(?:\.\d+)?)(k?)$/i.exec(
		text.replace(/[\s,$€£₹]|(lpa|lakhs?)$/gi, ""),
	);
	return match ? Number(match[1]) * (match[2] ? 1000 : 1) : null;
}

const plain = (text: string) => text.toLowerCase().replace(/\s*,\s*/g, ",");

/** "Austin, New York, NY" as two places, when "New York, NY" is a choice. */
function splitChoices(text: string, isChoice: (part: string) => boolean) {
	const pieces = text
		.split(",")
		.map((piece) => piece.trim())
		.filter(Boolean);
	const parts: string[] = [];
	for (let at = 0; at < pieces.length; ) {
		// The longest run that is a choice, or else just the next piece.
		let end = pieces.length;
		while (end > at + 1 && !isChoice(pieces.slice(at, end).join(","))) end--;
		parts.push(pieces.slice(at, end).join(", "));
		at = end;
	}
	return parts;
}

/** What was typed as an answer to this field, or what is wrong with it. */
function readTyped(
	field: FormField,
	typed: string,
): { value: FormAnswer } | { problem: string } {
	const text = typed.trim();
	const { component, options = [] } = field;
	let value: FormAnswer = text;
	if (["number", "money", "slider"].includes(component)) {
		const number = readNumber(text);
		if (number === null) return { problem: "Enter a number." };
		// To the cent, since 1.1k comes out a hair over 1100.
		value = component === "money" ? Math.round(number * 100) / 100 : number;
	} else if (component === "link" && !/^https?:\/\//i.test(text)) {
		value = `https://${text}`;
	} else if (options.length > 0) {
		const find = (part: string) =>
			options.find((option) => plain(option) === plain(part));
		const parts = takesSeveral(field)
			? splitChoices(text, (part) => find(part) !== undefined)
			: [text];
		const found: string[] = [];
		for (const part of parts) {
			const option = find(part) ?? (field.allowOther ? part : undefined);
			if (!option) {
				const near = options
					.filter((item) => item.toLowerCase().includes(part.toLowerCase()))
					.slice(0, 3);
				return {
					problem: near.length
						? `Did you mean ${near.join(", or ")}?`
						: `“${part}” isn’t one of the choices.`,
				};
			}
			found.push(option);
		}
		value = takesSeveral(field) ? found : found[0];
	}
	const problem = answerProblem(field, value);
	return problem ? { problem } : { value };
}

function placeholderOf(field: FormField) {
	if (field.placeholder) return field.placeholder;
	if (field.options?.length) return `e.g. ${field.options[0]}`;
	return field.hint ?? "Type your answer";
}

function toQuestion(field: FormField): AskUserQuestion {
	const rows = rowsOf(field);
	const title =
		field.unit && !field.label.includes(field.unit)
			? `${field.label} (${field.unit})`
			: field.label;
	const shared = {
		id: field.label,
		skippable: field.optional === true,
		nextLabel: "Next",
	};
	return rows.length > 0
		? {
				...shared,
				title: field.hint ? `${title} (${field.hint})` : title,
				options: rows.map((row) => ({ id: row, title: row })),
				multiSelect: takesSeveral(field),
				allowOther: field.allowOther === true,
			}
		: {
				...shared,
				title,
				freeText: true,
				freeTextMultiline: field.component === "textarea",
				freeTextPlaceholder: placeholderOf(field),
				freeTextValidate: (text) => {
					const read = readTyped(field, text);
					return "problem" in read ? read.problem : null;
				},
			};
}

function toAnswer(field: FormField, answer: AskUserAnswer | undefined) {
	if (!answer || answer.skipped) return undefined;
	const other = answer.otherText?.trim();
	if (rowsOf(field).length === 0) {
		const read = other ? readTyped(field, other) : undefined;
		return read && "value" in read ? read.value : undefined;
	}
	if (field.component === "yes_no" || field.component === "switch") {
		return answer.selectedIds[0] === "Yes";
	}
	const chosen = [...answer.selectedIds, ...(other ? [other] : [])];
	return takesSeveral(field) ? chosen : (other ?? chosen[0]);
}

type Given = Record<string, AskUserAnswer>;

/**
 * Where only one answer fits, the last thing they did is it: choosing from the list
 * drops what they typed, and typing drops the choice. The card keeps both.
 */
function onlyLatest(fields: FormField[], before: Given, after: Given): Given {
	const next = { ...after };
	for (const field of fields) {
		const answer = after[field.label];
		if (!answer || rowsOf(field).length === 0 || takesSeveral(field)) continue;
		const [chosen] = answer.selectedIds;
		if (!chosen || !answer.otherText) continue;
		const isNew = chosen !== before[field.label]?.selectedIds[0];
		next[field.label] = isNew
			? { ...answer, otherText: undefined }
			: { ...answer, selectedIds: [] };
	}
	return next;
}

/** The components page begins at answers that didn't go through. The app never does. */
export const StartsUnsentContext = createContext(false);

/** Answers that didn't go through. They are kept, so nothing is asked again. */
export function UnsentAnswers({
	problem,
	onRetry,
	onChange,
}: {
	problem: string;
	onRetry: () => void;
	onChange: () => void;
}) {
	const { size } = useSizeContext();
	return (
		<div className="flex flex-col items-start gap-3">
			<p
				role="alert"
				className={cn(typeClass("body", size), "text-destructive")}
			>
				{problem}
			</p>
			<div className="flex gap-2">
				<Button size="compact" onClick={onRetry}>
					Try again
				</Button>
				<Button variant="ghost" size="compact" onClick={onChange}>
					Change my answers
				</Button>
			</div>
		</div>
	);
}

/** A date to pick, in a card that looks like Fluid's for the other questions. */
function DateStep({
	field,
	place,
	value,
	onChange,
	onBack,
	onSkip,
	onNext,
}: {
	field: FormField;
	/** "Question 1 of 5" */
	place: string;
	value: string | undefined;
	onChange: (value: string | undefined) => void;
	onBack?: () => void;
	onSkip?: () => void;
	onNext: () => void;
}) {
	const id = useId();
	const shape = useShape();
	const { size } = useSizeContext();
	const icons = useIcons();
	const ready = value !== undefined && !answerProblem(field, value);
	return (
		<form
			className={cn(
				"w-full border border-border bg-card px-4 pt-3.5 pb-2 sm:px-5 sm:pt-4",
				shape.container,
			)}
			onSubmit={(event) => {
				event.preventDefault();
				if (ready) onNext();
			}}
		>
			<p className={cn(typeClass("caption", size), "text-muted-foreground")}>
				{place}
			</p>
			<Field className="mt-2">
				<FieldLabel
					htmlFor={id}
					className={cn(typeClass("title", size), "text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{field.label}
				</FieldLabel>
				<div className="-mx-2 mt-1 sm:-mx-3">
					<DateInput
						field={field}
						id={id}
						value={value}
						invalid={false}
						onChange={(next) =>
							onChange(typeof next === "string" ? next : undefined)
						}
					/>
				</div>
			</Field>
			<div className="-mx-2 mt-2 flex items-center gap-2 sm:-mx-3">
				{onBack && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						leadingIcon={icons["arrow-left"]}
						onClick={onBack}
					>
						Back
					</Button>
				)}
				<div className="ml-auto flex gap-2">
					{onSkip && (
						<Button type="button" variant="ghost" size="sm" onClick={onSkip}>
							Skip
						</Button>
					)}
					<Button type="submit" size="sm" disabled={!ready}>
						Next
					</Button>
				</div>
			</div>
		</form>
	);
}

/** Questions for the person, one at a time, in Fluid's own question card. */
export function QuestionSteps({
	fields,
	keepAs,
	skipLabel,
	skipping = false,
	onSkip,
	onComplete,
}: {
	fields: FormField[];
	/** What the answers so far are kept under, so a reload doesn’t lose them. */
	keepAs: string;
	/** Leaves all of it unanswered. */
	skipLabel: string;
	skipping?: boolean;
	onSkip: () => void;
	onComplete: (answers: FormAnswers) => void;
}) {
	const questions = useMemo(() => fields.map(toQuestion), [fields]);
	// The components page has no token, and keeps nothing.
	const token = useContext(SessionContext)?.token;
	// Answers only fit the questions they were given to, choices and limits included.
	const asked = useMemo(() => JSON.stringify(fields), [fields]);
	const [kept] = useState(() => {
		const last = token
			? readKept<{ asked: string; index: number; given: Given }>(keepAs)
			: null;
		return last?.asked === asked ? last : null;
	});
	const [index, setIndex] = useState(kept?.index ?? 0);
	const [given, setGiven] = useState<Given>(kept?.given ?? {});
	const field = fields[index];
	useEffect(() => {
		if (token && Object.keys(given).length) {
			keep(keepAs, { asked, index, given });
		}
	}, [token, keepAs, asked, index, given]);

	function finish(all: Given) {
		onComplete(
			Object.fromEntries(
				fields.flatMap((item) => {
					const value = toAnswer(item, all[item.label]);
					return value === undefined || isEmpty(value)
						? []
						: [[item.label, value]];
				}),
			),
		);
	}

	function setDate(value: string | undefined, skipped = false) {
		const next = {
			...given,
			[field.label]: {
				questionId: field.label,
				selectedIds: [],
				otherText: value,
				skipped,
			},
		};
		setGiven(next);
		return next;
	}

	function goOn(all: Given) {
		if (index < fields.length - 1) setIndex(index + 1);
		else finish(all);
	}

	// The card takes the cursor when it appears. Someone in the middle of writing
	// something else keeps it.
	const [writing] = useState(() => {
		const active =
			typeof document === "undefined" ? null : document.activeElement;
		return active instanceof HTMLTextAreaElement && active.value
			? active
			: null;
	});
	useEffect(() => writing?.focus({ preventScroll: true }), [writing]);

	return (
		<div className="flex w-full max-w-[520px] flex-col gap-1">
			{field?.component === "date" ? (
				<DateStep
					key={field.label}
					field={field}
					place={`Question ${index + 1} of ${fields.length}`}
					value={given[field.label]?.otherText}
					onChange={setDate}
					onBack={index > 0 ? () => setIndex(index - 1) : undefined}
					onSkip={
						field.optional ? () => goOn(setDate(undefined, true)) : undefined
					}
					onNext={() => goOn(given)}
				/>
			) : (
				<div
					// The card has no setting for which keyboard a phone opens.
					onFocusCapture={({ target }) => {
						if (field && target instanceof HTMLTextAreaElement) {
							target.inputMode =
								(rowsOf(field).length === 0 && phoneKeyboard(field)) || "";
						}
					}}
				>
					<AskUserQuestions
						// The cursor is cut in half at the very edge of the text field. The
						// numbers are keys to press, which a phone doesn't have.
						className="[&_textarea]:px-1.5! max-md:[&_[data-fluid-hover-index]>span>span[aria-hidden]:first-child]:text-transparent!"
						questions={questions}
						currentIndex={index}
						onCurrentIndexChange={setIndex}
						answers={given}
						onAnswersChange={(all) => setGiven(onlyLatest(fields, given, all))}
						onComplete={(all) => finish(onlyLatest(fields, given, all))}
					/>
				</div>
			)}
			<Button
				variant="ghost"
				size="compact"
				className="self-start"
				loading={skipping}
				onClick={onSkip}
			>
				{skipLabel}
			</Button>
		</div>
	);
}
