import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { useAskAgent } from "@/components/agent-prompt";
import { ApplicationAction } from "@/components/application-timeline";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import {
	type Applications,
	canApply,
	jobFromApplication,
	needsPerson,
	useApplications,
} from "@/components/use-applications";
import { type IconName, useIcons } from "@/lib/icon-context";
import { ShapeProvider } from "@/lib/shape-context";
import { cn } from "@/lib/utils";
import {
	ANY,
	EVERYTHING,
	type Filters,
	picksFor,
	useJobFilters,
} from "@/showcase/home-versions/job-filters";
import { LISTED_JOBS, type ListedJob } from "@/showcase/home-versions/jobs";
import { useSuggestions } from "@/showcase/home-versions/suggestions";

const FONTS =
	"https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Newsreader:opsz,wght@6..72,400..500&display=swap";
/**
 * Tsenta's own look instead of ours. Each version is a page of its own, so this can
 * restyle all of it, popups too, while the components stay as they are. The weights in
 * lib/font-weight.ts are made for Allo and come out too heavy in another font.
 */
const LOOK = `
:root { --font-sans: "DM Sans", sans-serif; }
:root:not(.dark) {
	--foreground: #1b3436;
	--muted-foreground: #667676;
	--border: #e3e7e4;
	--surface-1: #ffffff;
	--fluid-accent: #2f6165;
}
html, body { font-weight: 400; font-variation-settings: normal; }
[style*="560"] { font-variation-settings: "wght" 430 !important; }
[style*="720"] { font-variation-settings: "wght" 600 !important; }
[style*="880"] { font-variation-settings: "wght" 700 !important; }
`;
const SERIF = "[font-family:Newsreader,serif] font-normal tracking-[-0.02em]";

const SEARCHES: [string, Partial<Filters>][] = [
	["All jobs", {}],
	["Remote", { workplace: "Remote" }],
	["Entry level", { level: "Entry level" }],
];
/** How many "Apply to the top" applies to. */
const TOP = 5;

const notYet = () => toast("Only the home page is designed here.");

/**
 * Close to the design Tsenta shipped, tidied up: jobs first, search and filters above
 * them, and the assistant on the right. Only to look at, and only for a desktop.
 */
export function VersionC() {
	const applications = useApplications();
	const matches = useJobs();
	const [all] = useState<ListedJob[]>(() => [
		// The filters need more than the app knows about these.
		...matches.map((job, index) => ({
			...job,
			pay: 165_000,
			daysAgo: index,
			sponsorsVisas: index % 2 === 0,
		})),
		...LISTED_JOBS,
	]);
	const { filters, setFilters, found } = useJobFilters(all);
	const { rows, open, selectedMatchId } = applications;
	const selected =
		all.find(({ id }) => id === selectedMatchId) ??
		jobFromApplication(
			rows?.find(
				({ jobId }) => selectedMatchId !== null && jobId === selectedMatchId,
			),
		);
	const isOn = (search: Partial<Filters>) =>
		JSON.stringify({ ...filters, text: "" }) ===
		JSON.stringify({ ...EVERYTHING, ...search });
	const title =
		SEARCHES.find(([, search]) => isOn(search))?.[0] ?? "Your search";

	return (
		<ShapeProvider defaultShape="rounded">
			<link rel="stylesheet" href={FONTS} precedence="default" />
			<style>{LOOK}</style>
			<div className="flex min-h-dvh bg-surface-1 text-foreground">
				<Sidebar applied={rows?.length ?? 0}>
					{SEARCHES.map(([name, search]) => (
						<SidebarItem
							key={name}
							on={isOn(search)}
							inner
							onClick={() => setFilters({ ...EVERYTHING, ...search })}
						>
							{name}
						</SidebarItem>
					))}
				</Sidebar>
				<main className="min-w-0 flex-1 px-12 pt-10 pb-16">
					<div className="mx-auto flex max-w-[800px] flex-col">
						<h1 className={cn(SERIF, "text-[40px] leading-[1.1]")}>{title}</h1>
						<SearchBar jobs={all} filters={filters} onChange={setFilters} />
						<JobTable
							key={JSON.stringify(filters)}
							jobs={found}
							applications={applications}
						/>
					</div>
				</main>
				<div className="grid w-[380px] shrink-0 [&>*]:col-start-1 [&>*]:row-start-1">
					<Assistant
						applications={applications}
						inert={Boolean(selected)}
						onReview={(jobId) => open(jobId)}
					/>
					<JobDetailPanel
						match={selected ?? null}
						applications={applications}
					/>
				</div>
			</div>
		</ShapeProvider>
	);
}

function SidebarItem({
	icon,
	count,
	on = false,
	inner = false,
	onClick = notYet,
	children,
}: {
	icon?: IconName;
	count?: number;
	on?: boolean;
	/** One of the searches under Jobs. */
	inner?: boolean;
	onClick?: () => void;
	children: ReactNode;
}) {
	const icons = useIcons();
	return (
		<Button
			variant="ghost"
			leadingIcon={icon && icons[icon]}
			aria-current={on || undefined}
			onClick={onClick}
			className={cn(
				"w-full justify-start gap-3 text-sm text-white/70 [--tint-hover:rgb(255_255_255/0.07)] hover:text-white [&>span:last-child]:w-full [&>span:last-child]:justify-start [&>span:last-child>span]:flex-1",
				inner && "pl-[42px]",
				on &&
					"text-white [--tint:rgb(255_255_255/0.12)] [--tint-hover:rgb(255_255_255/0.12)] bg-white/10",
			)}
		>
			<span className="flex w-full items-center justify-between">
				{children}
				{count ? (
					<span className="text-white/50 text-xs tabular-nums">{count}</span>
				) : null}
			</span>
		</Button>
	);
}

function Sidebar({
	applied,
	children,
}: {
	applied: number;
	children: ReactNode;
}) {
	const { balance } = useDashboard();
	return (
		<nav
			aria-label="Main"
			className="sticky top-0 flex h-dvh w-[232px] shrink-0 flex-col bg-[#203f42] px-3 pt-8 pb-5 text-white"
		>
			<p className={cn(SERIF, "px-3 text-[28px] leading-none")}>Tsenta</p>
			<div className="mt-9 flex flex-col gap-0.5">
				<SidebarItem icon="search" onClick={() => {}}>
					Jobs
				</SidebarItem>
				{children}
				<div className="h-3" />
				<SidebarItem icon="folder" count={applied}>
					Applications
				</SidebarItem>
				<SidebarItem icon="inbox">Inbox</SidebarItem>
				<SidebarItem icon="users">People</SidebarItem>
				<SidebarItem icon="message-circle">Interview</SidebarItem>
			</div>
			<div className="mt-auto flex flex-col gap-4 px-3">
				{balance.status === "ready" && balance.data !== null && (
					<div className="flex items-center justify-between whitespace-nowrap text-[13px]">
						<span className="text-white/70">
							<span className="text-white">{balance.data}</span> applications
							left
						</span>
						<Button
							variant="ghost"
							size="compact"
							onClick={notYet}
							className="-mr-2 px-2 text-white [--tint-hover:rgb(255_255_255/0.07)] hover:text-white"
						>
							Upgrade
						</Button>
					</div>
				)}
				<p className="border-white/12 border-t pt-4 text-sm text-white/70">
					Sam Rivera
				</p>
			</div>
		</nav>
	);
}

function SearchBar({
	jobs,
	filters,
	onChange,
}: {
	jobs: ListedJob[];
	filters: Filters;
	onChange: (filters: Filters) => void;
}) {
	return (
		<search className="mt-7 flex flex-col gap-3">
			<Input
				value={filters.text}
				onChange={(event) => onChange({ ...filters, text: event.target.value })}
				placeholder="Search by title or company"
				aria-label="Search by title or company"
				className="h-12 px-4 text-[15px]"
			/>
			<div className="flex flex-wrap gap-2">
				{picksFor(jobs).map(([key, any, options]) => (
					<Select
						key={key}
						value={filters[key]}
						onValueChange={(value) => onChange({ ...filters, [key]: value })}
					>
						<SelectTrigger
							aria-label={any.replace("Any ", "Filter by ")}
							className={cn(
								"w-auto min-w-0 px-3",
								filters[key] !== ANY && "border-foreground/50 bg-hover",
							)}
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
					variant="ghost"
					aria-pressed={filters.sponsors}
					onClick={() => onChange({ ...filters, sponsors: !filters.sponsors })}
					className={cn(
						"border border-border px-3 text-foreground",
						filters.sponsors && "border-foreground/50 bg-hover",
					)}
				>
					Sponsors visas
				</Button>
			</div>
		</search>
	);
}

const ago = (days: number) =>
	days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;

function JobTable({
	jobs,
	applications,
}: {
	jobs: ListedJob[];
	applications: Applications;
}) {
	const { apply, applyAll, pass, passed, rows, select, selectedMatchId } =
		applications;
	const { stateOf } = applications;
	const [sort, setSort] = useState("match");
	const shown = jobs
		.filter(({ id }) => !passed.includes(id))
		.sort((a, b) =>
			sort === "match"
				? (b.matchScore ?? 0) - (a.matchScore ?? 0)
				: a.daysAgo - b.daysAgo,
		);
	const top = rows
		? shown.filter(({ id }) => canApply(stateOf(id).stage)).slice(0, TOP)
		: [];
	return (
		<section aria-label="Jobs" className="mt-10">
			<div className="flex min-h-9 items-center gap-1 border-border border-b pb-4">
				<p className="mr-auto text-[15px]">
					{shown.length} {shown.length === 1 ? "match" : "matches"}
				</p>
				<Select value={sort} onValueChange={setSort}>
					<SelectTrigger
						variant="borderless"
						aria-label="Sort by"
						className="w-auto min-w-0 px-3 text-muted-foreground"
					/>
					<SelectContent>
						<SelectItem index={0} value="match">
							Best match first
						</SelectItem>
						<SelectItem index={1} value="new">
							Newest first
						</SelectItem>
					</SelectContent>
				</Select>
				{top.length > 1 && (
					<Button onClick={() => applyAll(top.map(({ id }) => id))}>
						Apply to the top {top.length}
					</Button>
				)}
			</div>
			{shown.length === 0 && (
				<p className="py-16 text-center text-muted-foreground text-sm">
					No jobs fit this search. Try taking a filter off.
				</p>
			)}
			<CardGroup orientation="inline">
				{shown.map((job) => {
					const state = stateOf(job.id);
					return (
						<Card
							key={job.id}
							selected={selectedMatchId === job.id}
							onClick={() => select(selectedMatchId === job.id ? null : job.id)}
							label={`${job.title} at ${job.companyName}`}
							className="gap-4 py-1.5 pl-3"
						>
							<span
								aria-hidden="true"
								className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#e8efec] text-[#2f6165] text-base dark:bg-white/10 dark:text-white"
							>
								{job.companyName[0]}
							</span>
							<CardHeader className="gap-2">
								<CardTitle className="max-w-full whitespace-nowrap text-[15px]">
									{job.title}
								</CardTitle>
								<CardDescription className="truncate">
									{[job.companyName, job.location, ago(job.daysAgo)]
										.filter(Boolean)
										.join(" · ")}
								</CardDescription>
							</CardHeader>
							<CardFooter className="gap-1 pr-3">
								<span className="mr-4 text-[13px] text-muted-foreground tabular-nums">
									{job.matchScore}% match
								</span>
								{rows &&
									(canApply(state.stage) ? (
										<>
											<Button
												variant="ghost"
												onClick={() => pass(job)}
												className="px-3"
											>
												Skip
											</Button>
											<Button
												variant="ghost"
												onClick={() => apply(job.id)}
												className="border border-border bg-surface-1 px-4 text-foreground hover:border-foreground/40"
											>
												Apply
											</Button>
										</>
									) : (
										<ApplicationAction
											state={state}
											onPress={() => apply(job.id)}
										/>
									))}
							</CardFooter>
						</Card>
					);
				})}
			</CardGroup>
		</section>
	);
}

function Assistant({
	applications,
	inert,
	onReview,
}: {
	applications: Applications;
	inert: boolean;
	onReview: (jobId: string) => void;
}) {
	const icons = useIcons();
	const ask = useAskAgent();
	const suggestions = useSuggestions(applications);
	const [text, setText] = useState("");
	const waiting =
		applications.rows?.filter(
			({ stage, jobId }) => jobId && needsPerson(stage),
		) ?? [];
	const next = waiting[0]?.jobId;
	const SendIcon = icons["arrow-up"];
	return (
		<aside
			aria-label="Assistant"
			inert={inert}
			className="sticky top-0 flex h-dvh flex-col border-border border-l px-6 pt-10 pb-6"
		>
			<h2 className={cn(SERIF, "text-[22px] leading-none")}>Assistant</h2>
			{next && (
				<div className="mt-7 rounded-xl bg-[#eef3f1] p-5 dark:bg-white/5">
					<p className="font-medium text-[15px]">
						{waiting.length === 1
							? "1 application needs you"
							: `${waiting.length} applications need you`}
					</p>
					<p className="mt-1 text-muted-foreground text-sm leading-5">
						{waiting.map(({ companyName }) => companyName).join(" and ")}
					</p>
					<Button className="mt-4" onClick={() => onReview(next)}>
						Review
					</Button>
				</div>
			)}
			<div className="mt-auto flex flex-col items-start gap-2">
				{suggestions.map(({ text, onPress }) => (
					<Button
						key={text}
						variant="ghost"
						onClick={onPress}
						className="border border-border px-3 text-foreground"
					>
						{text}
					</Button>
				))}
			</div>
			<form
				className="mt-4 flex items-center gap-2 rounded-xl border border-border p-1.5 focus-within:border-foreground/40"
				onSubmit={(event) => {
					event.preventDefault();
					if (text.trim()) ask(text.trim());
				}}
			>
				<Input
					value={text}
					onChange={(event) => setText(event.target.value)}
					placeholder="Ask anything"
					aria-label="Ask anything"
					className="border-0 px-2.5 text-[15px] hover:bg-transparent"
				/>
				<Button
					type="submit"
					size="icon"
					aria-label="Send"
					disabled={!text.trim()}
				>
					<SendIcon size={16} />
				</Button>
			</form>
		</aside>
	);
}
