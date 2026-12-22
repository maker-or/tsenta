import { motion, useReducedMotion } from "motion/react";
import { type ComponentProps, type MouseEvent, useState } from "react";
import {
	APPLY_ENABLED,
	ApplicationButton,
	isApplying,
	type useApplications,
} from "@/components/application-timeline";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { jobSubtitle, MatchLogo } from "@/components/job-detail-panel";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const dashboardLimit = 3;
type RowChange = "enter" | "exit";

// CardGroup injects the hover index into its direct children. Forward it to Card.
function MatchRow({
	change,
	onSettled,
	...props
}: ComponentProps<typeof Card> & {
	change?: RowChange;
	onSettled: (change: RowChange) => void;
}) {
	const reduced = useReducedMotion();
	const exiting = change === "exit";
	const fade = {
		duration: reduced
			? spring.fast.duration
			: exiting
				? spring.moderate.exit.duration
				: spring.moderate.duration,
		ease: [0.23, 1, 0.32, 1] as const,
	};
	return (
		<motion.div
			inert={exiting}
			aria-hidden={exiting || undefined}
			className={change ? "overflow-clip" : undefined}
			initial={
				change === "enter"
					? { height: reduced ? "auto" : 0, opacity: 0, y: reduced ? 0 : 6 }
					: false
			}
			animate={{
				height: exiting && !reduced ? 0 : "auto",
				opacity: exiting ? 0 : 1,
				x: exiting && !reduced ? -8 : 0,
				y: 0,
			}}
			transition={{ height: spring.moderate, opacity: fade, x: fade, y: fade }}
			onAnimationComplete={() => {
				if (change) onSettled(change);
			}}
		>
			<Card {...props} />
		</motion.div>
	);
}

export function TopMatches({
	browsing,
	onBrowse,
	applications,
}: {
	browsing: boolean;
	onBrowse: () => void;
	applications: ReturnType<typeof useApplications>;
}) {
	const { size } = useSizeContext();
	const { jobs: jobsPart, reload } = useDashboard();
	const jobs = useJobs();
	const {
		selectedMatchId,
		showTimeline,
		progress,
		select,
		apply,
		applyAll,
		pass,
		passed,
	} = applications;
	const [end, setEnd] = useState(dashboardLimit);
	const [changes, setChanges] = useState<Record<string, RowChange>>({});
	function settle(id: string, change: RowChange) {
		setChanges((prev) => {
			if (prev[id] !== change) return prev;
			const next = { ...prev };
			delete next[id];
			return next;
		});
	}
	const remaining = jobs.filter((job) => !passed.includes(job.id));
	const candidates = browsing ? jobs : jobs.slice(0, end);
	const matches = candidates.filter((job) => !passed.includes(job.id));
	const nextIndex = jobs.findIndex(
		(job, index) => index >= end && !passed.includes(job.id),
	);
	function showMore(event: MouseEvent<HTMLButtonElement>) {
		if (matches.length < dashboardLimit && nextIndex !== -1) {
			if (event.detail > 0)
				setChanges((prev) => ({ ...prev, [jobs[nextIndex].id]: "enter" }));
			setEnd(nextIndex + 1);
		} else onBrowse();
	}
	// Passed jobs stop participating in Apply all immediately, even during their exit.
	const rows = candidates.filter(
		(job) => !passed.includes(job.id) || changes[job.id] === "exit",
	);
	const available = matches.filter((job) => !isApplying(progress[job.id]));

	return (
		<section
			aria-labelledby="top-matches-heading"
			className="@container flex flex-col gap-3"
		>
			<div className="flex items-center justify-between">
				<h2
					id="top-matches-heading"
					className={cn(typeClass("title", size), "text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{browsing ? "Browse jobs" : "Top Matches"}
				</h2>
				{!browsing && (
					<Button
						variant="primary"
						size="default"
						disabled={!APPLY_ENABLED || !available.length}
						onClick={() => applyAll(available.map((job) => job.id))}
					>
						Apply all
					</Button>
				)}
			</div>
			{jobsPart.status === "loading" && (
				<div aria-busy="true" className="flex flex-col gap-3 px-2.5 py-3">
					<span className="sr-only">Loading matches</span>
					{Array.from({ length: dashboardLimit }, (_, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholders.
						<div key={index} className="flex h-14 items-center gap-3">
							<Skeleton className="size-12 rounded-full" />
							<div className="flex flex-1 flex-col gap-2">
								<Skeleton className="h-4 w-1/2" />
								<Skeleton className="h-3.5 w-1/3" />
							</div>
						</div>
					))}
				</div>
			)}
			{jobsPart.status === "error" && (
				<LoadError message={jobsPart.message} onRetry={reload} />
			)}
			<CardGroup orientation="inline">
				{rows.map((match) => {
					const step = progress[match.id];
					return (
						<MatchRow
							change={changes[match.id]}
							onSettled={(change) => settle(match.id, change)}
							key={match.id}
							selected={selectedMatchId === match.id}
							onClick={() =>
								select(
									selectedMatchId === match.id && !showTimeline
										? null
										: match.id,
								)
							}
							label={`${match.title} at ${match.companyName}`}
							className="pl-2.5 @max-[400px]:grid @max-[400px]:grid-cols-[auto_minmax(0,1fr)] @max-[400px]:gap-y-0 @max-[400px]:pb-3"
						>
							<MatchLogo job={match} />
							<CardHeader>
								<CardTitle>{match.title}</CardTitle>
								<CardDescription className={typeClass("body", size)}>
									{jobSubtitle(match)}
								</CardDescription>
							</CardHeader>
							<CardFooter className="pr-2.5 @max-[400px]:col-start-2 @max-[400px]:ml-0">
								<ApplicationButton
									step={step}
									onClick={() => apply(match.id)}
								/>
								<Button
									size="compact"
									variant="ghost"
									onClick={(event) => {
										if (event.detail > 0)
											setChanges((prev) => ({ ...prev, [match.id]: "exit" }));
										pass(match.id);
									}}
								>
									Pass
								</Button>
							</CardFooter>
						</MatchRow>
					);
				})}
			</CardGroup>
			{jobsPart.status !== "ready" ? null : !remaining.length ? (
				<p className={cn(typeClass("body", size), "text-muted-foreground")}>
					{jobs.length ? "No more jobs to show." : jobsPart.data.emptyMessage}
				</p>
			) : (
				!browsing && (
					<Button
						variant="ghost"
						size="compact"
						className="self-center"
						onClick={showMore}
					>
						Show more
					</Button>
				)
			)}
		</section>
	);
}
