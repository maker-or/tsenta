import { motion } from "motion/react";
import {
	Fragment,
	type KeyboardEvent as KeyPress,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	AccordionContent,
	AccordionGroup,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsItem } from "@/components/ui/tabs";
import { Tooltip, TooltipGroup } from "@/components/ui/tooltip";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { SizeProvider, typeClass } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";
import {
	type Detail,
	type Device,
	type Entry,
	type Named,
	type Setting,
	settle,
	type Values,
} from "@/showcase/entry";

const DEVICES: Device[] = ["desktop", "phone"];

/**
 * Puts the component in focus in one of its states. A topic opens to its states, and
 * the state it is in opens to what can differ there, so each choice leads to the next.
 */
export function StatePanel({
	entry,
	setting,
	onChange,
	onClose,
}: {
	entry: Entry;
	setting: Setting;
	onChange: (setting: Setting) => void;
	onClose: () => void;
}) {
	const icons = useIcons();
	const { values, device, round } = setting;
	const { topics } = entry;
	const current = topics.find(({ states }) => values.state in states);
	const [open, setOpen] = useState(current?.name ?? "");
	// On a phone it would cover the component.
	const [folded, setFolded] = useState(() => window.innerWidth < 768);

	const set = (changed: Partial<Values>) =>
		onChange({
			...setting,
			values: settle(entry, { ...values, ...changed } as Values),
		});
	const statesOf = (topic: Entry["topics"][number]) => (
		<Options
			label={topic.name}
			options={topic.states}
			value={values.state}
			onChange={(state) => set({ state })}
		>
			<Details
				// Not the same as the key of the row above it.
				key={`about ${values.state}`}
				details={entry.details?.(values) ?? []}
				values={values}
				onChange={set}
			/>
		</Options>
	);

	if (folded) {
		return (
			<Button
				className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] md:top-4 md:bottom-auto"
				leadingIcon={icons["sliders-horizontal"]}
				onClick={() => setFolded(false)}
			>
				States
			</Button>
		);
	}
	const Restart = icons["rotate-ccw"];
	const Fold = icons.minus;
	const Close = icons.x;
	return (
		<SizeProvider size="compact">
			<motion.aside
				aria-label={`States of ${entry.name}`}
				initial={{ opacity: 0, y: 8 }}
				animate={{ opacity: 1, y: 0 }}
				transition={spring.moderate}
				className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] flex max-h-[55dvh] flex-col rounded-3xl border border-border bg-surface-1 shadow-surface-4 md:inset-x-auto md:top-4 md:right-4 md:bottom-auto md:max-h-[calc(100dvh-2rem)] md:w-72"
			>
				<header className="flex items-start gap-2 py-3 pr-3 pl-5">
					<div className="min-w-0 flex-1 pt-1">
						<h2
							className={typeClass("subtitle", "default")}
							style={{ fontVariationSettings: fontWeights.semibold }}
						>
							{entry.name}
						</h2>
						<p
							aria-live="polite"
							className={cn(
								typeClass("caption", "default"),
								"truncate text-muted-foreground",
							)}
						>
							{current?.states[values.state]?.[0]}
						</p>
					</div>
					<TooltipGroup>
						<div className="flex">
							<Tooltip content="Start over" side="bottom">
								<Button
									variant="ghost"
									size="icon-compact"
									aria-label="Start over"
									onClick={() => onChange({ ...setting, round: round + 1 })}
								>
									<Restart size={16} />
								</Button>
							</Tooltip>
							<Tooltip content="Hide" side="bottom">
								<Button
									variant="ghost"
									size="icon-compact"
									aria-label="Hide"
									onClick={() => setFolded(true)}
								>
									<Fold size={16} />
								</Button>
							</Tooltip>
							<Tooltip content="Show all" side="bottom">
								<Button
									variant="ghost"
									size="icon-compact"
									aria-label="Show all"
									onClick={onClose}
								>
									<Close size={16} />
								</Button>
							</Tooltip>
						</div>
					</TooltipGroup>
				</header>

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-2">
					{topics.length === 1 ? (
						statesOf(topics[0])
					) : (
						<AccordionGroup
							type="single"
							collapsible
							highlight="trigger"
							className="w-full"
							value={open}
							onValueChange={setOpen}
						>
							{topics.map((topic, index) => (
								<AccordionItem
									key={topic.name}
									index={index}
									value={topic.name}
									className={cn(
										"py-2.5",
										index > 0 && "border-border border-t",
									)}
								>
									<AccordionTrigger>{topic.name}</AccordionTrigger>
									<AccordionContent className="p-0 pb-3">
										{statesOf(topic)}
									</AccordionContent>
								</AccordionItem>
							))}
						</AccordionGroup>
					)}
				</div>

				<footer className="flex flex-col items-center gap-1 border-border border-t p-2">
					{entry.longText && (
						<div className="flex items-center">
							<Switch
								label="Long text"
								disabled={!entry.longText(values)}
								checked={values.longText === true}
								onToggle={() => set({ longText: values.longText !== true })}
							/>
							<Meaning
								name="Long text"
								means="Makes the names and messages very long, to see if they still fit."
							/>
						</div>
					)}
					<Tabs
						aria-label="Screen"
						selectedIndex={DEVICES.indexOf(device)}
						onSelect={(index) =>
							onChange({ ...setting, device: DEVICES[index] })
						}
					>
						<TabsItem index={0} label="Desktop" />
						<TabsItem index={1} label="Phone" />
					</Tabs>
				</footer>
			</motion.aside>
		</SizeProvider>
	);
}

/**
 * Fluid's list moves through every row inside it, also those of a smaller list under
 * the chosen one. This does the same, with only the rows that are its own.
 */
function keepToOwnRows(event: KeyPress<HTMLDivElement>) {
	const list = event.currentTarget;
	const rows = [
		...list.querySelectorAll<HTMLElement>("[data-fluid-hover-index]"),
	].filter((row) => row.parentElement?.closest("[role=radiogroup]") === list);
	const at = rows.indexOf(event.target as HTMLElement);
	if (at < 0) return;
	const next = {
		ArrowDown: at + 1,
		ArrowRight: at + 1,
		ArrowUp: at - 1,
		ArrowLeft: at - 1,
		Home: 0,
		End: rows.length - 1,
	}[event.key];
	if (next === undefined) return;
	event.preventDefault();
	event.stopPropagation();
	const row = rows[(next + rows.length) % rows.length];
	row.focus();
	row.click();
}

function Options({
	label,
	options,
	value,
	onChange,
	children,
}: {
	label: string;
	options: Partial<Record<string, Named>>;
	value: string;
	onChange: (value: string) => void;
	/** Goes right under the chosen one, since it is about that one. */
	children?: ReactNode;
}) {
	return (
		<RadioGroup
			aria-label={label}
			className="w-full"
			value={value in options ? value : ""}
			onValueChange={onChange}
			onKeyDownCapture={keepToOwnRows}
		>
			{Object.entries(options).flatMap(([option, named], index) => [
				<Row
					key={option}
					index={index}
					value={option}
					name={named?.[0] ?? option}
					means={named?.[1] ?? ""}
					chosen={option === value}
				/>,
				option === value && children,
			])}
		</RadioGroup>
	);
}

/** What goes before one of a few names: "A", "B" or "C". */
const before = (index: number, count: number) =>
	index === 0 ? " " : index === count - 1 ? " or " : ", ";

/** What can differ in the state it is in. Nothing at all for most. */
function Details({
	details,
	values,
	onChange,
}: {
	details: Detail[];
	values: Values;
	onChange: (changed: Partial<Values>) => void;
}) {
	if (!details.length) return null;
	return (
		<motion.div
			initial={{ opacity: 0, y: -4 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
			// The list around it has its own keys and focus.
			onClick={(event) => event.stopPropagation()}
			onKeyDown={(event) => event.stopPropagation()}
			onFocus={(event) => event.stopPropagation()}
			className="mt-1.5 mb-3 ml-5 flex flex-col gap-3 border-border border-l pl-2"
		>
			{details.map((detail) => {
				const { key } = detail;
				if ("note" in detail) {
					return (
						<p
							key={key}
							className={cn(
								typeClass("caption", "default"),
								"pl-2 text-muted-foreground",
							)}
						>
							{detail.note}
						</p>
					);
				}
				if ("options" in detail) {
					const { buttons = [] } = detail;
					return (
						<div key={key} className="flex flex-col gap-1">
							<p
								aria-hidden="true"
								className={cn(
									typeClass("caption", "default"),
									"pl-2 text-muted-foreground",
								)}
							>
								{detail.ask}
								{buttons.map((button, index) => (
									<Fragment key={button}>
										{before(index, buttons.length)}
										<span
											className="whitespace-nowrap text-foreground"
											style={{ fontVariationSettings: fontWeights.bold }}
										>
											“{button}”
										</span>
									</Fragment>
								))}
							</p>
							<Options
								label={
									detail.ask +
									buttons
										.map(
											(button, index) =>
												`${before(index, buttons.length)}“${button}”`,
										)
										.join("")
								}
								options={detail.options}
								value={String(values[key])}
								onChange={(value) => onChange({ [key]: value })}
							/>
						</div>
					);
				}
				return (
					<div key={key} className="flex items-center justify-between pr-1">
						<Switch
							label={detail.label}
							checked={values[key] === true}
							onToggle={() => onChange({ [key]: values[key] !== true })}
						/>
						<Meaning name={detail.label} means={detail.means} />
					</div>
				);
			})}
		</motion.div>
	);
}

/** The list finds the chosen row by `value`, so that has to be a prop of this. */
function Row({
	index,
	value,
	name,
	means,
	chosen,
}: {
	index: number;
	value: string;
	name: string;
	means: string;
	chosen: boolean;
}) {
	return (
		<>
			<RadioItem
				index={index}
				value={value}
				label={name}
				// Room for the button over its end. The list finds its rows again when one
				// changes size, not when one only moves, so the chosen one is never the
				// same size as before. It can't be seen.
				className={chosen ? "pr-10" : "pr-9"}
			/>
			{/* A button can't be inside a choice, so it lies on top of it. */}
			<div className="relative z-20 -mt-0.5 h-0">
				<Meaning
					name={name}
					means={means}
					className="absolute right-1 bottom-0"
				/>
			</div>
		</>
	);
}

/** What something means, on hover, or on a press where there is no mouse. */
function Meaning({
	name,
	means,
	className,
}: {
	name: string;
	means: string;
	className?: string;
}) {
	const icons = useIcons();
	const [hovered, setHovered] = useState(false);
	const [pressed, setPressed] = useState(false);
	const [beside, setBeside] = useState(0);
	const button = useRef<HTMLButtonElement>(null);
	/** How far it is to the edge of the panel, so the words don't cover its rows. */
	function measure() {
		const panel = button.current?.closest("aside");
		if (!button.current || !panel) return;
		const { left } = button.current.getBoundingClientRect();
		setBeside(left - panel.getBoundingClientRect().left + 8);
	}
	useEffect(() => {
		if (!pressed) return;
		const close = (event: Event) => {
			if (event instanceof KeyboardEvent) {
				if (event.key === "Escape") setPressed(false);
			} else if (!button.current?.contains(event.target as Node)) {
				setPressed(false);
			}
		};
		document.addEventListener("pointerdown", close, true);
		document.addEventListener("keydown", close, true);
		return () => {
			document.removeEventListener("pointerdown", close, true);
			document.removeEventListener("keydown", close, true);
		};
	}, [pressed]);
	const Info = icons.info;
	// On a phone the panel is as wide as the screen, so there is no room beside it.
	const narrow = window.innerWidth < 768;
	return (
		<Tooltip
			content={means}
			side={narrow ? "top" : "left"}
			sideOffset={narrow ? undefined : beside}
			className="max-w-60 whitespace-normal text-pretty px-3"
			forceOpen={hovered || pressed}
			onOpenChange={(open) => {
				measure();
				setHovered(open);
			}}
		>
			<Button
				ref={button}
				variant="ghost"
				size="icon-compact"
				className={className}
				aria-label={`${name}: ${means}`}
				onClick={(event) => {
					// Only explains the row it is on, and doesn't choose it.
					event.stopPropagation();
					measure();
					setPressed(!pressed);
				}}
			>
				<Info size={14} />
			</Button>
		</Tooltip>
	);
}
