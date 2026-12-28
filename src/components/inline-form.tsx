import {
	Fragment,
	type ReactNode,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { ButtonRow } from "@/components/button-row";
import { OWN_HOVER } from "@/components/chat-row";
import { PICK_MONTH_AND_YEAR } from "@/components/date-caption";
import { Button } from "@/components/ui/button";
import { CheckboxGroup, CheckboxItem } from "@/components/ui/checkbox-group";
import {
	Combobox,
	ComboboxChips,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioItem } from "@/components/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
	answerProblem,
	type FormAnswer,
	type FormAnswers,
	type FormField,
	formatAnswer,
	isEmpty,
	phoneKeyboard,
	startingAnswer,
} from "@/lib/inline-form";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

type ControlProps = {
	field: FormField;
	id: string;
	value: FormAnswer | undefined;
	invalid: boolean;
	onChange: (value: FormAnswer | undefined) => void;
};

const TEXT_INPUTS = {
	text: {},
	email: { type: "email", autoComplete: "email" },
	phone: { type: "tel", autoComplete: "tel" },
	link: { type: "url", autoComplete: "url" },
	number: { autoComplete: "off" },
} as const;

/** "120000" as "120,000" while it is typed. */
function MoneyInput({ field, id, value, invalid, onChange }: ControlProps) {
	return (
		<Input
			id={id}
			inputMode="numeric"
			autoComplete="off"
			placeholder={field.placeholder}
			aria-invalid={invalid || undefined}
			value={typeof value === "number" ? value.toLocaleString("en-US") : ""}
			onChange={(event) => {
				// Cents don't matter in a salary: "85,000.50" is 85,000.
				const digits = event.target.value.split(".")[0].replace(/\D/g, "");
				onChange(digits ? Number(digits.slice(0, 12)) : undefined);
			}}
		/>
	);
}

export function DateInput({ field, id, value, onChange }: ControlProps) {
	const [day = "", time = ""] =
		typeof value === "string" ? value.split("T") : [];
	const [year, month, date] = day.split("-").map(Number);
	const pad = (part: number) => String(part).padStart(2, "0");
	const change = (nextDay: string, nextTime: string) =>
		onChange(nextTime ? `${nextDay}T${nextTime}` : nextDay || undefined);
	return (
		<DatePicker
			id={id}
			aria-label={field.label}
			calendarProps={PICK_MONTH_AND_YEAR}
			value={day ? new Date(year, month - 1, date) : undefined}
			onValueChange={(next) =>
				change(
					next
						? `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`
						: "",
					time,
				)
			}
			{...(field.withTime && {
				time: time || null,
				onTimeChange: (next: string | null) => change(day, next ?? ""),
			})}
		/>
	);
}

/** Selects the chosen answer as the list opens, so typing replaces it. Sits in the
 * list, which is only there while it is open. */
function SelectAnswer({ id, answer }: { id: string; answer: string }) {
	const first = useRef(answer);
	useEffect(() => {
		// After the press that opened it, which would put the cursor back.
		const frame = requestAnimationFrame(() => {
			const input = document.getElementById(id);
			if (
				input instanceof HTMLInputElement &&
				first.current &&
				input.value === first.current
			) {
				input.select();
			}
		});
		return () => cancelAnimationFrame(frame);
	}, [id]);
	return null;
}

function ComboboxControl({
	field,
	id,
	value,
	invalid,
	onChange,
}: ControlProps) {
	// What the person added themselves is offered again, like the rest.
	const [added, setAdded] = useState<string[]>([]);
	const shared = {
		items: [...(field.options ?? []), ...added],
		onCreate: field.allowOther
			? (query: string) => {
					setAdded((items) => [...items, query]);
					return query;
				}
			: undefined,
		createLabel: (query: string) => `Add “${query}”`,
	};
	const input = {
		id,
		placeholder: field.placeholder ?? "Type to search…",
		"aria-invalid": invalid || undefined,
	};
	const list = (
		<ComboboxContent>
			{typeof value === "string" && <SelectAnswer id={id} answer={value} />}
			<ComboboxEmpty>Nothing found</ComboboxEmpty>
			<ComboboxList>
				{(item) => {
					const text = typeof item === "string" ? item : item.value;
					return (
						<ComboboxItem key={text} value={text}>
							{text}
						</ComboboxItem>
					);
				}}
			</ComboboxList>
		</ComboboxContent>
	);
	return field.multiple ? (
		<Combobox
			{...shared}
			multiple
			value={Array.isArray(value) ? value : []}
			onValueChange={onChange}
		>
			<ComboboxChips {...input} />
			{list}
		</Combobox>
	) : (
		<Combobox
			{...shared}
			value={typeof value === "string" ? value : ""}
			onValueChange={onChange}
		>
			<ComboboxInput {...input} />
			{list}
		</Combobox>
	);
}

function Control(props: ControlProps) {
	const { field, id, value, invalid, onChange } = props;
	const { component, label, options = [] } = field;
	switch (component) {
		case "textarea":
			return (
				<Textarea
					id={id}
					placeholder={field.placeholder}
					aria-invalid={invalid || undefined}
					value={typeof value === "string" ? value : ""}
					onChange={(event) => onChange(event.target.value)}
				/>
			);
		case "number":
			return (
				<Input
					id={id}
					type="number"
					inputMode={phoneKeyboard(field)}
					min={field.min}
					max={field.max}
					step={field.step}
					placeholder={field.placeholder}
					aria-invalid={invalid || undefined}
					value={typeof value === "number" ? value : ""}
					onChange={(event) =>
						onChange(
							event.target.value === ""
								? undefined
								: Number(event.target.value),
						)
					}
				/>
			);
		case "money":
			return <MoneyInput {...props} />;
		case "slider":
			return (
				<Slider
					aria-label={label}
					min={field.min}
					max={field.max}
					step={field.step}
					value={typeof value === "number" ? value : (field.min ?? 0)}
					onChange={(next) => onChange([next].flat()[0])}
					formatValue={(next) => formatAnswer(field, next)}
				/>
			);
		case "switch":
			return (
				<Switch
					label={label}
					checked={value === true}
					onToggle={() => onChange(value !== true)}
				/>
			);
		case "yes_no":
			return (
				<RadioGroup
					aria-label={label}
					value={value === undefined ? "" : value ? "Yes" : "No"}
					onValueChange={(next) => onChange(next === "Yes")}
				>
					<RadioItem index={0} value="Yes" label="Yes" />
					<RadioItem index={1} value="No" label="No" />
				</RadioGroup>
			);
		case "radio":
			return (
				<RadioGroup
					aria-label={label}
					value={typeof value === "string" ? value : ""}
					onValueChange={onChange}
				>
					{options.map((option, index) => (
						<RadioItem
							key={option}
							index={index}
							value={option}
							label={option}
						/>
					))}
				</RadioGroup>
			);
		case "checkboxes": {
			const checked = Array.isArray(value) ? value : [];
			return (
				<CheckboxGroup
					aria-label={label}
					checkedIndices={new Set(checked.map((item) => options.indexOf(item)))}
				>
					{options.map((option, index) => (
						<CheckboxItem
							key={option}
							index={index}
							label={option}
							checked={checked.includes(option)}
							onToggle={() =>
								onChange(
									options.filter(
										(item) => checked.includes(item) !== (item === option),
									),
								)
							}
						/>
					))}
				</CheckboxGroup>
			);
		}
		case "select":
			return (
				<Select
					value={typeof value === "string" ? value : ""}
					onValueChange={onChange}
				>
					<SelectTrigger
						id={id}
						placeholder={field.placeholder ?? "Choose one"}
						aria-invalid={invalid || undefined}
					/>
					<SelectContent>
						{options.map((option, index) => (
							<SelectItem key={option} index={index} value={option}>
								{option}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			);
		case "combobox":
			return <ComboboxControl {...props} />;
		case "date":
			return <DateInput {...props} />;
		default:
			return (
				<Input
					id={id}
					{...TEXT_INPUTS[field.keyboard ?? component]}
					inputMode={phoneKeyboard(field)}
					placeholder={field.placeholder}
					aria-invalid={invalid || undefined}
					value={typeof value === "string" ? value : ""}
					onChange={(event) => onChange(event.target.value)}
				/>
			);
	}
}

/** Several controls under one question, so a label can't point at just one. */
const GROUPS = ["yes_no", "radio", "checkboxes", "slider", "date"];

function Question(props: ControlProps & { problem?: string }) {
	const { field, id, value, problem } = props;
	const notes: ReactNode = (
		<>
			{field.hint && <FieldDescription>{field.hint}</FieldDescription>}
			{problem && <FieldError>{problem}</FieldError>}
		</>
	);
	const text = (
		<>
			{field.label}
			{/* The slider writes the unit with its value. */}
			{field.unit && field.component !== "slider" && ` (${field.unit})`}
			{field.optional && isEmpty(value) && " · Optional"}
		</>
	);
	if (GROUPS.includes(field.component)) {
		return (
			<FieldSet data-invalid={problem ? true : undefined}>
				<FieldLegend variant="label">{text}</FieldLegend>
				<Control {...props} />
				{notes}
			</FieldSet>
		);
	}
	return (
		<Field data-invalid={problem ? true : undefined}>
			{field.component !== "switch" && (
				<FieldLabel htmlFor={id}>{text}</FieldLabel>
			)}
			<Control {...props} />
			{notes}
		</Field>
	);
}

/** Questions for the person, answered in place. */
export function InlineForm({
	fields,
	initial,
	sending,
	submitting = sending,
	submitLabel = "Continue",
	skipLabel = "Skip",
	pinned = false,
	divider,
	onChange,
	onSubmit,
	onSkip,
}: {
	fields: FormField[];
	/** Answers that are already there, by question. */
	initial?: Record<string, FormAnswer | undefined>;
	/** An answer is on its way. */
	sending: boolean;
	/** What is on its way is the answers, not the skip. */
	submitting?: boolean;
	submitLabel?: string;
	skipLabel?: string;
	/** Keeps the buttons in sight, for a form with a panel to itself. */
	pinned?: boolean;
	/** Something to show before the question at this place. */
	divider?: { before: number; content: ReactNode };
	onChange?: (answers: Record<string, FormAnswer | undefined>) => void;
	onSubmit: (answers: FormAnswers) => void;
	onSkip: () => void;
}) {
	const id = useId();
	const form = useRef<HTMLFormElement>(null);
	const [answers, setAnswers] = useState<
		Record<string, FormAnswer | undefined>
	>(() =>
		Object.fromEntries(
			fields.map((field) => [
				field.label,
				initial?.[field.label] ?? startingAnswer(field),
			]),
		),
	);
	const [problems, setProblems] = useState<Record<string, string | undefined>>(
		{},
	);

	function submit() {
		const found = Object.fromEntries(
			fields.map((field) => [
				field.label,
				answerProblem(field, answers[field.label]),
			]),
		);
		setProblems(found);
		const first = fields.findIndex((field) => found[field.label]);
		if (first >= 0) {
			form.current
				?.querySelectorAll("[data-question]")
				[first]?.querySelector<HTMLElement>(
					"input:not([type=hidden]):not([aria-hidden=true]), textarea, button, [tabindex='0']",
				)
				?.focus();
			return;
		}
		onSubmit(
			Object.fromEntries(
				Object.entries(answers).filter(
					(entry): entry is [string, FormAnswer] => !isEmpty(entry[1]),
				),
			),
		);
	}

	return (
		<form
			ref={form}
			noValidate
			className="w-full max-w-md"
			onSubmit={(event) => {
				event.preventDefault();
				if (!sending) submit();
			}}
		>
			<fieldset disabled={sending} className="contents">
				<FieldGroup className="gap-5">
					{fields.map((field, index) => (
						<Fragment key={field.label}>
							{divider?.before === index && divider.content}
							<div data-question>
								<Question
									field={field}
									id={`${id}-${index}`}
									value={answers[field.label]}
									invalid={problems[field.label] !== undefined}
									problem={problems[field.label]}
									onChange={(value) => {
										const next = { ...answers, [field.label]: value };
										setAnswers(next);
										onChange?.(next);
										setProblems((all) => ({
											...all,
											[field.label]: undefined,
										}));
									}}
								/>
							</div>
						</Fragment>
					))}
					{divider?.before === fields.length && divider.content}
				</FieldGroup>
			</fieldset>
			<div
				className={cn(
					"mt-5",
					pinned && "sticky bottom-0 z-20 bg-surface-1 pt-3 pb-1",
				)}
			>
				<ButtonRow>
					<Button
						type="button"
						variant="ghost"
						className={OWN_HOVER}
						disabled={sending}
						onClick={onSkip}
					>
						{skipLabel}
					</Button>
					<Button type="submit" loading={submitting} disabled={sending}>
						{submitLabel}
					</Button>
				</ButtonRow>
			</div>
		</form>
	);
}

/** "2026-12-23" as "Dec 23, 2026", in the person's own style. */
function displayAnswer(field: FormField, value: FormAnswer) {
	if (field.component !== "date" || typeof value !== "string") {
		return formatAnswer(field, value);
	}
	// Without a time, "T00:00" keeps the day in the person's own time zone.
	return new Date(
		value.includes("T") ? value : `${value}T00:00`,
	).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: field.withTime ? "short" : undefined,
	});
}

/** What the person answered, once the form is sent. */
export function FormSummary({
	fields,
	answers,
}: {
	fields: FormField[];
	answers: FormAnswers;
}) {
	const { size } = useSizeContext();
	return (
		<dl
			className={cn(
				"flex w-full max-w-md flex-col gap-3",
				typeClass("body", size),
			)}
		>
			{fields.map((field) => {
				const value = answers[field.label];
				return (
					<div key={field.label}>
						<dt className="text-muted-foreground">{field.label}</dt>
						<dd className="whitespace-pre-wrap break-words">
							{value === undefined ? "Left empty" : displayAnswer(field, value)}
						</dd>
					</div>
				);
			})}
		</dl>
	);
}
