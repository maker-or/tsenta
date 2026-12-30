import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { BriefCard, BriefOnItsWay } from "@/components/brief-card";
import { CoachMarks, HOME_TOUR_STEPS } from "@/components/coach-marks";
import { JobSearchComposer } from "@/components/job-search-composer";
import { type BriefState, LogoMenu } from "@/components/logo-menu";
import { MonthlySummary } from "@/components/monthly-summary";
import type { Mode } from "@/components/session";
import {
	SidebarInset,
	SidebarProvider,
	SidebarTrigger,
} from "@/components/ui/sidebar";
import { useApplications } from "@/components/use-applications";
import { defineEntry } from "@/showcase/entry";
import { never, PretendBackend } from "@/showcase/pretend-backend";
import type { BriefContent } from "../../convex/lib/brief";

function Summary() {
	return (
		<MonthlySummary applications={useApplications()} onAttention={() => {}} />
	);
}

/** The dashboard while it loads, with the brief in its place. */
function WithBrief({
	content,
	open = false,
	start = "ready",
	fullScreen,
}: {
	content: BriefContent;
	open?: boolean;
	/** How far today's brief is at first. */
	start?: BriefState;
	fullScreen?: boolean;
}) {
	const [state, setState] = useState(start);
	const [asked, setAsked] = useState(false);
	const [mode, setMode] = useState<Mode>("live");
	const [tourOpen, setTourOpen] = useState(false);
	const comes = asked && state === "making";
	useEffect(() => {
		if (!comes) return;
		const timer = window.setTimeout(() => setState("ready"), 3_000);
		return () => window.clearTimeout(timer);
	}, [comes]);
	const card = (onPhone: boolean) =>
		state === "none" ? null : state === "making" ? (
			<BriefOnItsWay banner={onPhone} />
		) : (
			<BriefCard
				opens={asked}
				onOpened={() => setAsked(false)}
				banner={onPhone}
				brief={{
					id: "pretend",
					day: "2025-12-23",
					sandbox: mode === "sandbox",
					content,
				}}
				// There are two places for it, and only one of them is on the page.
				defaultOpen={open && window.innerWidth < 768 === onPhone}
				fullScreen={fullScreen}
				onAsk={({ text }) =>
					toast("In the app, Mochi starts on this right away.", {
						description: text,
					})
				}
			/>
		);
	return (
		<PretendBackend
			answers={{ list: never }}
			dashboard={{ firstName: { status: "loading" } }}
		>
			<SidebarProvider>
				<AppSidebar
					logo={
						<LogoMenu
							mode={mode}
							onMode={setMode}
							brief={state}
							onBrief={() => {
								setAsked(true);
								if (state === "none") setState("making");
							}}
							onTour={() => {
								window.setTimeout(() => setTourOpen(true), 180);
							}}
							onComponents={() => {
								window.location.assign("/components");
							}}
						/>
					}
					brief={card(false)}
				/>
				<SidebarInset className="bg-surface-1">
					<div className="flex min-h-11 items-center px-6 pt-1.5 md:hidden">
						<SidebarTrigger className="mr-1 -ml-3 size-11 [&_svg]:size-6!" />
					</div>
					<div className="mx-auto grid w-full max-w-[640px] gap-12 px-6 pt-10">
						<div className="-mt-5 -mb-2 empty:hidden md:hidden">
							{card(true)}
						</div>
						<div data-tour="summary">
							<Summary />
						</div>
						<div data-tour="composer">
							<JobSearchComposer />
						</div>
					</div>
				</SidebarInset>
				<CoachMarks
					open={tourOpen}
					steps={HOME_TOUR_STEPS}
					onClose={() => setTourOpen(false)}
				/>
			</SidebarProvider>
		</PretendBackend>
	);
}

/** `/morning-brief`: the brief as it is on the home screen, waiting to be opened. */
export function MorningBriefPreview() {
	return <WithBrief content={FULL} />;
}

// Made up, like everything on this page.
const SEARCH = {
	focus: "Frontend Engineer",
	tip: "It has the most new openings this week. Look for the ones that ask for design systems.",
	roles: [
		{ name: "Frontend Engineer", count: 24 },
		{ name: "Product Engineer", count: 16 },
		{ name: "Design Engineer", count: 9 },
	],
	partial: false,
};
export const FULL: BriefContent = {
	prepare: [
		{
			kind: "interview",
			company: "Brightwater Labs",
			messageId: "mail-1",
			when: "Wednesday, December 24 at 3:00 PM Pacific",
			tip: "Pick one project and practise the trade-offs you made, since Theo will ask about both.",
		},
	],
	search: SEARCH,
	quiet: [
		{ company: "Harborlight Health", role: "Frontend Engineer", days: 12 },
		{ company: "Fernway Maps", role: "Product Engineer", days: 16 },
	],
	reading: [
		{
			title: "How to test a date picker without a mouse",
			source: "Fieldnotes",
			url: "https://example.com/date-picker",
			published: "2025-12-18T09:00:00Z",
			reason: "Keyboard use comes up in most frontend interviews.",
		},
		{
			title: "What a small team learned from its first design system",
			source: "Studio Hours",
			url: "https://example.com/design-system",
			published: "2025-12-15T09:00:00Z",
			reason: "Design systems are in many of the jobs you want.",
		},
	],
	unchecked: [],
};
const PARTS = ["prepare", "search", "quiet", "reading"] as const;
/** The one that showed last for each number, so the next is never the same. */
const lastShown = new Map<string, string>();
const partsOf = (content: BriefContent) =>
	PARTS.filter((part) => [content[part] ?? []].flat().length > 0).join();

/** The brief with only so many of its four parts, any of them. */
function someOf(count: `${keyof typeof OPENED}`): BriefContent {
	const left = new Set(
		PARTS.map((part) => ({ part, at: Math.random() }))
			.sort((a, b) => a.at - b.at)
			.slice(0, Number(count))
			.map(({ part }) => part),
	);
	const content = {
		prepare: left.has("prepare") ? FULL.prepare : [],
		search: left.has("search") ? FULL.search : undefined,
		quiet: left.has("quiet") ? FULL.quiet : [],
		reading: left.has("reading") ? FULL.reading : [],
		unchecked: [],
	};
	const same = count !== "4" && partsOf(content) === lastShown.get(count);
	return same ? someOf(count) : content;
}

const CLOSED = {
	closed: [
		"In its place",
		"It only says what it is. Press it to open it, or press the logo.",
	],
	none: [
		"Not made yet",
		"Press the logo, then Start brief. It opens once it is made.",
	],
	making: ["Being made", "You asked for it, and it is on its way."],
} satisfies Record<string, [string, string]>;
const OPENED = {
	1: ["One part", "Any one of the four. Start over to see another."],
	2: ["Two parts", "Any two of the four. Start over to see others."],
	3: [
		"Three parts",
		"Any one of the four is left out. Start over for another.",
	],
	4: [
		"Four parts",
		"What to prepare, where to look, who to ask, and what to read.",
	],
} satisfies Record<number, [string, string]>;
type State = `${keyof typeof OPENED}` | keyof typeof CLOSED;

export const morningBrief = defineEntry<{ state: State }>({
	id: "morning-brief",
	name: "Morning brief",
	widths: { desktop: 1100, phone: 390 },
	heights: { desktop: 760, phone: 780 },
	topics: [
		{ name: "Closed", states: CLOSED },
		{ name: "Opened", states: OPENED },
	],
	start: { state: "closed" },
	Demo({ values: { state } }) {
		const [content] = useState(() =>
			state in CLOSED ? FULL : someOf(state as `${keyof typeof OPENED}`),
		);
		useEffect(() => {
			lastShown.set(state, partsOf(content));
		}, [state, content]);
		return (
			<WithBrief
				content={content}
				open={state in OPENED}
				start={state === "none" || state === "making" ? state : "ready"}
				fullScreen
			/>
		);
	},
});
