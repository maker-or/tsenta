import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import { type IconComponent, useIcons } from "@/lib/icon-context";
import { LevelIcon, PlaceIcon } from "@/lib/icons-keyline";
import { cn } from "@/lib/utils";
import type { ListedJob } from "@/showcase/home-versions/jobs";

export const ANY = "any";
export const EVERYTHING = {
	text: "",
	place: ANY,
	level: ANY,
	workplace: ANY,
	pay: ANY,
	posted: ANY,
	sponsors: false,
};
export type Filters = typeof EVERYTHING;
type Pick = Exclude<keyof Filters, "text" | "sponsors">;

const fits = (job: ListedJob, filters: Filters) => {
	const words = filters.text.toLowerCase().split(/\s+/).filter(Boolean);
	const about = `${job.title} ${job.companyName}`.toLowerCase();
	return (
		words.every((word) => about.includes(word)) &&
		[ANY, job.location].includes(filters.place) &&
		[ANY, job.level].includes(filters.level) &&
		[ANY, job.workplaceType].includes(filters.workplace) &&
		(filters.pay === ANY || (job.pay ?? 0) >= Number(filters.pay)) &&
		(filters.posted === ANY || job.daysAgo <= Number(filters.posted)) &&
		(!filters.sponsors || job.sponsorsVisas)
	);
};

export function useJobFilters(jobs: ListedJob[]) {
	const [filters, setFilters] = useState(EVERYTHING);
	return {
		filters,
		setFilters,
		found: jobs.filter((job) => fits(job, filters)),
	};
}

/** Each value there is among the jobs, once. */
const among = (values: (string | null)[]) =>
	[...new Set(values.filter((value) => value !== null))].map(
		(value) => [value, value] as const,
	);

/** What can be picked for each filter. */
export const picksFor = (
	jobs: ListedJob[],
): [Pick, string, (readonly [string, string])[]][] => [
	[
		"place",
		"Any place",
		// Remote is a workplace, not a place.
		among(jobs.map(({ location }) => location)).filter(
			([place]) => !place.startsWith("Remote"),
		),
	],
	["level", "Any level", among(jobs.map(({ level }) => level))],
	[
		"workplace",
		"Any workplace",
		among(jobs.map(({ workplaceType }) => workplaceType)),
	],
	[
		"pay",
		"Any pay",
		[
			["100000", "$100k or more"],
			["150000", "$150k or more"],
			["175000", "$175k or more"],
		],
	],
	[
		"posted",
		"Any time",
		[
			["1", "Past 24 hours"],
			["3", "Past 3 days"],
			["7", "Past week"],
		],
	],
];

/** Search, and what narrows it down. */
export function JobFilters({
	jobs,
	filters,
	onChange,
}: {
	jobs: ListedJob[];
	filters: Filters;
	onChange: (filters: Filters) => void;
}) {
	const icons = useIcons();
	const CloseIcon = icons.x;
	const FilterIcon = icons["sliders-horizontal"];
	const [open, setOpen] = useState(false);
	const picks = picksFor(jobs);
	const pictures: Record<Pick, IconComponent> = {
		place: PlaceIcon,
		level: LevelIcon,
		workplace: icons.home,
		pay: icons.tag,
		posted: icons.clock,
	};
	const filtered =
		filters.sponsors || picks.some(([key]) => filters[key] !== ANY);
	const narrowed = filters.text !== "" || filtered;
	const pill = (on: boolean) =>
		cn(
			// Its picture takes the place of the arrow.
			"w-auto min-w-0 [&>svg]:hidden",
			on ? "border-foreground/40 bg-active" : "border-transparent",
		);

	return (
		<search className="flex flex-col gap-3">
			{/* The same shape as the composer. */}
			<div className="flex h-14 items-center gap-1 rounded-full border-2 border-neutral-400/70 pr-2.5 pl-6 transition-colors duration-80 focus-within:border-foreground/50 dark:border-neutral-600/70 dark:focus-within:border-neutral-400/80">
				<Input
					type="text"
					value={filters.text}
					onChange={(event) =>
						onChange({ ...filters, text: event.target.value })
					}
					placeholder="Search by job title or company"
					aria-label="Search by job title or company"
					enterKeyHint="search"
					className="rounded-none border-0 px-0 text-lg placeholder:text-muted-foreground/65 hover:bg-transparent"
				/>
				{narrowed && (
					<Button
						variant="ghost"
						size="icon"
						aria-label="Clear search and filters"
						onClick={() => onChange(EVERYTHING)}
					>
						<CloseIcon size={16} />
					</Button>
				)}
				<Button
					variant="ghost"
					size="icon"
					aria-label="Filters"
					className="text-foreground"
					aria-expanded={open}
					active={open || filtered}
					onClick={() => setOpen(!open)}
				>
					<FilterIcon size={18} />
				</Button>
			</div>
			<div
				className={cn(
					"-mx-1.5 -my-1 flex items-center justify-between overflow-x-auto py-1 [scrollbar-width:none] max-md:-mx-6 max-md:gap-1 max-md:px-4.5 md:flex-wrap md:gap-y-1.5 md:overflow-visible [&>*]:shrink-0",
					!open && "hidden",
				)}
			>
				{picks.map(([key, any, options]) => (
					<Select
						key={key}
						size="compact"
						value={filters[key]}
						onValueChange={(value) => onChange({ ...filters, [key]: value })}
					>
						<SelectTrigger
							icon={pictures[key]}
							aria-label={any.replace("Any ", "Filter by ")}
							className={pill(filters[key] !== ANY)}
						/>
						<SelectContent>
							{[[ANY, any] as const, ...options].map(([value, name], index) => (
								<SelectItem key={value} index={index} value={value}>
									{name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				))}
				<Button
					variant={filters.sponsors ? "tertiary" : "ghost"}
					size="compact"
					leadingIcon={icons.globe}
					title="Only employers that sponsor visas"
					active={filters.sponsors}
					aria-pressed={filters.sponsors}
					className="text-foreground [&_svg]:text-muted-foreground"
					onClick={() => onChange({ ...filters, sponsors: !filters.sponsors })}
				>
					Visa help
				</Button>
			</div>
		</search>
	);
}
