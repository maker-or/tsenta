import { motion, useReducedMotion } from "motion/react";
import {
	type ComponentProps,
	type MouseEvent,
	useEffect,
	useState,
} from "react";
import { AddResume } from "@/components/add-on-tsenta";
import { useAskAgent } from "@/components/agent-prompt";
import { ApplicationAction } from "@/components/application-timeline";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { jobSubtitle, MatchLogo } from "@/components/job-detail-panel";
import { MochiScene } from "@/components/mochi-scene";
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
import { type Applications, canApply } from "@/components/use-applications";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const dashboardLimit = 3;
/** How long a job says "Applying" before it moves to Your applications. */
const LEAVE_MS = 1_500;
const MORE_JOBS = "Find me more jobs, beyond my top matches";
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
	applications: Applications;
}) {
	const { size } = useSizeContext();
	const { jobs: jobsPart, reload } = useDashboard();
	const jobs = useJobs();
	const {
		selectedMatchId,
		showTimeline,
		stateOf,
		select,
		apply,
		applyAll,
		pass,
		passed,
		rows: applied,
	} = applications;
	const askAgent = useAskAgent();
	const [resumeAsked, setResumeAsked] = useState(false);
	// Once it has an application it is under Your applications.
	const [left, setLeft] = useState<string[]>([]);
	const leaving = jobs
		.filter(({ id }) => {
			const { application, stage } = stateOf(id);
			return (
				application &&
				!["starting", "failed", "skipped"].includes(stage) &&
				!left.includes(id)
			);
		})
		.map(({ id }) => id)
		.join(" ");
	useEffect(() => {
		if (!leaving) return;
		const ids = leaving.split(" ");
		const timer = window.setTimeout(() => {
			setChanges((all) => ({
				...all,
				...Object.fromEntries(ids.map((id) => [id, "exit" as const])),
			}));
			setLeft((all) => [...all, ...ids]);
		}, LEAVE_MS);
		return () => window.clearTimeout(timer);
	}, [leaving]);
	const isGone = (id: string) => passed.includes(id) || left.includes(id);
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
	const remaining = jobs.filter((job) => !isGone(job.id));
	const candidates = browsing ? jobs : jobs.slice(0, end);
	const matches = candidates.filter((job) => !isGone(job.id));
	const nextIndex = jobs.findIndex(
		(job, index) => index >= end && !isGone(job.id),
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
		(job) => !isGone(job.id) || changes[job.id] === "exit",
	);
	const available = applied
		? matches.filter((job) => canApply(stateOf(job.id).stage))
		: [];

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
				{/* One job has its own button. */}
				{!browsing && available.length > 1 && (
					<Button
						variant="primary"
						size="default"
						onClick={() => applyAll(available.map((job) => job.id))}
					>
						Apply to {available.length}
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
				<div className="py-4">
					<MochiScene
						kind="torn"
						text={
							browsing ? "The jobs didn’t load" : "Your matches didn’t load"
						}
						action="Try again"
						onAction={reload}
					/>
				</div>
			)}
			{rows.length > 0 && (
				<CardGroup orientation="inline">
					{rows.map((match) => {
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
									<CardTitle className="min-w-0 max-w-full whitespace-nowrap">
										{match.title}
									</CardTitle>
									<CardDescription
										className={cn(typeClass("body", size), "truncate")}
									>
										{jobSubtitle(match)}
									</CardDescription>
								</CardHeader>
								<CardFooter className="pr-2.5 @max-[400px]:col-start-2 @max-[400px]:ml-0">
									{/* Not before it is known which ones they applied to. */}
									{applied && (
										<ApplicationAction
											state={stateOf(match.id)}
											onPress={() => apply(match.id)}
										/>
									)}
									{applied && canApply(stateOf(match.id).stage) && (
										<Button
											size="compact"
											variant="ghost"
											onClick={(event) => {
												if (event.detail > 0)
													setChanges((prev) => ({
														...prev,
														[match.id]: "exit",
													}));
												pass(match, () =>
													setChanges((prev) => ({
														...prev,
														[match.id]: "enter",
													})),
												);
											}}
										>
											Pass
										</Button>
									)}
								</CardFooter>
							</MatchRow>
						);
					})}
				</CardGroup>
			)}
			{jobsPart.status !== "ready" ? null : jobsPart.data.needsResume ? (
				<AddResume
					stillMissing={resumeAsked}
					onAdded={() => {
						setResumeAsked(true);
						return reload();
					}}
				/>
			) : !remaining.length ? (
				jobs.length || jobsPart.data.allDecided ? (
					<div className="py-4">
						<MochiScene
							kind="done"
							action="Find more jobs"
							onAction={() => askAgent(MORE_JOBS)}
						/>
					</div>
				) : (
					<div className="py-4">
						<MochiScene
							kind="waiting"
							text={jobsPart.data.emptyMessage.replace(/\.$/, "")}
							action="Find more jobs"
							onAction={() => askAgent(MORE_JOBS)}
						/>
					</div>
				)
			) : (
				!browsing &&
				remaining.length > matches.length && (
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
