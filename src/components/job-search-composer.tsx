import {
	Fragment,
	type KeyboardEvent,
	useCallback,
	useMemo,
	useRef,
	useState,
} from "react";
import type { AutocompleteItemData } from "@/components/ui/autocomplete";
import {
	Autocomplete,
	AutocompleteContent,
	AutocompleteEmpty,
	AutocompleteInput,
	AutocompleteItem,
	AutocompleteList,
	AutocompleteMatch,
} from "@/components/ui/autocomplete";
import { Button } from "@/components/ui/button";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

type SlotKey = "role" | "location" | "experience";

interface SlotOption {
	value: string;
	label: string;
	slot: SlotKey;
	description: string;
	matchCount: number;
}

interface ActiveMention {
	start: number;
	end: number;
	query: string;
}

const SLOT_OPTIONS: readonly SlotOption[] = [
	// role
	{
		value: "role:product-designer",
		label: "Product Designer",
		slot: "role",
		description: "End-to-end UX, flows & prototyping",
		matchCount: 22,
	},
	{
		value: "role:senior-visual-designer",
		label: "Senior Visual Designer",
		slot: "role",
		description: "Brand, systems & visual craft",
		matchCount: 14,
	},
	{
		value: "role:design-engineer",
		label: "Design Engineer",
		slot: "role",
		description: "UI architecture, motion & React",
		matchCount: 9,
	},
	{
		value: "role:staff-frontend-engineer",
		label: "Staff Frontend Engineer",
		slot: "role",
		description: "Core product UI & design systems",
		matchCount: 11,
	},
	{
		value: "role:product-manager",
		label: "Product Manager",
		slot: "role",
		description: "Strategy, discovery & roadmaps",
		matchCount: 16,
	},
	// location
	{
		value: "location:remote",
		label: "Remote",
		slot: "location",
		description: "Work from anywhere across timezones",
		matchCount: 31,
	},
	{
		value: "location:hybrid",
		label: "Hybrid",
		slot: "location",
		description: "2–3 days in office with flexibility",
		matchCount: 18,
	},
	{
		value: "location:san-francisco",
		label: "San Francisco, CA",
		slot: "location",
		description: "Bay Area startups & AI product teams",
		matchCount: 19,
	},
	{
		value: "location:new-york",
		label: "New York, NY",
		slot: "location",
		description: "NYC metro roles & design studios",
		matchCount: 12,
	},
	{
		value: "location:chennai",
		label: "Chennai, IN",
		slot: "location",
		description: "Local product & enterprise teams",
		matchCount: 8,
	},
	// experience
	{
		value: "experience:entry",
		label: "Entry level",
		slot: "experience",
		description: "0–1 years · internships & new grad",
		matchCount: 15,
	},
	{
		value: "experience:mid",
		label: "Mid-level",
		slot: "experience",
		description: "2–4 years · owning features end-to-end",
		matchCount: 27,
	},
	{
		value: "experience:senior",
		label: "Senior",
		slot: "experience",
		description: "5+ years · leading projects & craft",
		matchCount: 21,
	},
	{
		value: "experience:staff",
		label: "Staff / Lead",
		slot: "experience",
		description: "8+ years · cross-team direction",
		matchCount: 7,
	},
];

const OPTION_BY_LABEL = new Map(SLOT_OPTIONS.map((o) => [o.label, o]));
const KNOWN_LABELS_LOWER = SLOT_OPTIONS.map((o) => o.label.toLowerCase());

const ACTIVE_TRIGGER_PATTERN = /(^|\s)@([A-Za-z0-9 +\-/]*)$/;

function detectActiveMention(text: string): ActiveMention | null {
	const match = ACTIVE_TRIGGER_PATTERN.exec(text);
	if (!match) return null;

	const leadingSpace = match[1];
	const query = match[2];

	// Stop suggesting after double spaces or a completed @mention followed by space.
	if (query.endsWith("  ")) return null;
	if (
		query.endsWith(" ") &&
		KNOWN_LABELS_LOWER.includes(query.trimEnd().toLowerCase())
	) {
		return null;
	}

	const start = match.index + leadingSpace.length;
	return { start, end: text.length, query };
}

export interface JobSearchComposerProps {
	onSubmit?: (prompt: string) => void;
}

export function JobSearchComposer({ onSubmit }: JobSearchComposerProps) {
	const icons = useIcons();
	const { size } = useSizeContext();
	const inputRef = useRef<HTMLInputElement>(null);

	const [value, setValue] = useState("");
	const [dismissedStart, setDismissedStart] = useState<number | null>(null);

	const activeMention = useMemo(() => detectActiveMention(value), [value]);

	const isOpen =
		activeMention !== null && activeMention.start !== dismissedStart;
	const canSubmit = value.trim().length > 0;

	const filterOption = useCallback((item: SlotOption, rawValue: string) => {
		const mention = detectActiveMention(rawValue);
		if (!mention) return false;
		const q = mention.query.trim().toLowerCase();
		if (!q) return true;
		return (
			item.label.toLowerCase().includes(q) ||
			item.slot.toLowerCase().includes(q) ||
			item.description.toLowerCase().includes(q)
		);
	}, []);

	const visibleOptions = useMemo(
		() => SLOT_OPTIONS.filter((item) => filterOption(item, value)),
		[filterOption, value],
	);

	const handleValueChange = useCallback(
		(next: string) => {
			// When Base UI accepts an option from AutocompleteList, it passes the
			// selected item's label. Splice it into the current @mention span so the
			// rest of the user's sentence and the @ symbol are preserved.
			if (
				activeMention !== null &&
				OPTION_BY_LABEL.has(next) &&
				!next.startsWith("@")
			) {
				const before = value.slice(0, activeMention.start);
				const inserted = `@${next} `;
				const nextValue = `${before}${inserted}`;
				setValue(nextValue);
				setDismissedStart(activeMention.start);
				requestAnimationFrame(() => {
					const el = inputRef.current;
					if (!el) return;
					el.focus();
					el.setSelectionRange(nextValue.length, nextValue.length);
				});
				return;
			}

			setValue(next);
			const nextMention = detectActiveMention(next);
			if (!nextMention || nextMention.start !== dismissedStart) {
				setDismissedStart(null);
			}
		},
		[activeMention, value, dismissedStart],
	);

	const handleOpenChange = useCallback(
		(nextOpen: boolean) => {
			if (!nextOpen && activeMention !== null) {
				setDismissedStart(activeMention.start);
			} else if (nextOpen && activeMention !== null) {
				setDismissedStart(null);
			}
		},
		[activeMention],
	);

	const handleSubmit = useCallback(() => {
		const trimmed = value.trim();
		if (!trimmed) return;
		onSubmit?.(trimmed);
	}, [value, onSubmit]);

	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLInputElement>) => {
			if (event.key === "Enter" && !event.shiftKey && !isOpen) {
				event.preventDefault();
				handleSubmit();
			}
		},
		[isOpen, handleSubmit],
	);

	const ArrowUpIcon = icons["arrow-up"];

	return (
		<div className="relative">
			<Autocomplete
				items={SLOT_OPTIONS}
				value={value}
				onValueChange={handleValueChange}
				filter={filterOption}
				inlineComplete={false}
				open={isOpen}
				onOpenChange={handleOpenChange}
			>
				<div className="relative">
					<AutocompleteInput
						ref={inputRef}
						placeholder="Find @role in @location for a @experience"
						enterKeyHint="search"
						aria-label="Describe the role you're looking for. Type @ to insert role, location, or experience suggestions."
						onKeyDown={handleKeyDown}
						className={cn(
							"h-auto min-h-[136px] items-start rounded-[28px] border-2 border-neutral-400/70 bg-transparent px-5 pt-5 pb-14",
							"hover:bg-transparent focus-within:border-foreground/50 dark:border-neutral-600/70 dark:focus-within:border-neutral-400/80",
							// Fluid AutocompleteInput stretches its inner span/input to fill the tall container;
							// pinning both to the top keeps single-line text and caret aligned to pt-5 instead of centered.
							"[&>span]:self-start [&_input]:h-6 [&_input]:text-lg [&_input]:leading-6 [&_input]:placeholder:text-muted-foreground/65",
						)}
					/>

					<div className="pointer-events-none absolute right-3 bottom-3 flex justify-end">
						<Button
							variant="primary"
							size="icon"
							aria-label="Search matching roles"
							disabled={!canSubmit}
							onClick={handleSubmit}
							className="pointer-events-auto h-9 w-[52px] shrink-0 rounded-full"
						>
							<ArrowUpIcon size={16} strokeWidth={2} />
						</Button>
					</div>
				</div>

				<AutocompleteContent
					side="bottom"
					align="start"
					sideOffset={8}
					className="w-[380px] min-w-0 max-w-[calc(100vw-2.5rem)]"
				>
					<AutocompleteList className="p-1.5">
						{(rawItem: AutocompleteItemData, index: number) => {
							const opt = rawItem as SlotOption;
							const prev = index > 0 ? visibleOptions[index - 1] : undefined;
							const showDivider = prev !== undefined && prev.slot !== opt.slot;

							return (
								<Fragment>
									{showDivider && (
										<hr className="mx-3 my-1.5 h-px shrink-0 border-0 bg-border" />
									)}
									<AutocompleteItem
										value={opt.value}
										className={cn(
											"h-auto min-h-[50px] items-center gap-2.5 px-3 py-2",
											// Override AutocompleteRowContent default single-line truncate/trim wrapper
											// so the title/description stack and right-aligned count sit on one axis.
											"[&>span:first-of-type]:my-0 [&>span:first-of-type]:flex [&>span:first-of-type]:items-center [&>span:first-of-type]:gap-3 [&>span:first-of-type]:overflow-visible [&>span:first-of-type]:py-0 [&>span:first-of-type]:whitespace-normal [&>span:first-of-type]:[text-box:none]",
										)}
									>
										<span className="flex min-w-0 flex-1 flex-col gap-0.5">
											<span
												className={cn(
													typeClass("body", size),
													"truncate text-foreground",
												)}
												style={{
													fontVariationSettings: fontWeights.semibold,
												}}
											>
												<AutocompleteMatch
													text={opt.label}
													query={activeMention?.query ?? ""}
												/>
											</span>
											<span
												className={cn(
													typeClass("caption", size),
													"truncate text-muted-foreground",
												)}
											>
												{opt.description}
											</span>
										</span>
										<span
											className={cn(
												typeClass("caption", size),
												"shrink-0 tabular-nums text-muted-foreground/80",
											)}
										>
											{opt.matchCount} roles
										</span>
									</AutocompleteItem>
								</Fragment>
							);
						}}
					</AutocompleteList>
					<AutocompleteEmpty className="px-3 py-4 text-left">
						No matching roles, locations, or experience levels.
					</AutocompleteEmpty>
				</AutocompleteContent>
			</Autocomplete>
		</div>
	);
}
