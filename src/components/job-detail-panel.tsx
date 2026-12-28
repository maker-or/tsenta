import { useAction } from "convex/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
	FailureNote,
	FormReview,
	ResumeReview,
	WentWrong,
} from "@/components/application-review";
import {
	ApplicationAction,
	ApplicationTimeline,
	CompletedMark,
} from "@/components/application-timeline";
import { type JobMatch, useJobs } from "@/components/dashboard-data";
import { Briefcase } from "@/components/icons/duotone/briefcase";
import { MapPin } from "@/components/icons/duotone/map-pin";
import { SignalHigh } from "@/components/icons/duotone/signal-high";
import { errorCode, useSession } from "@/components/session";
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
import { useIcons } from "@/lib/icon-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";

export function MatchLogo({
	job,
	className,
}: {
	job: JobMatch;
	className?: string;
}) {
	const score = job.matchScore;
	return (
		<span
			role="img"
			aria-label={score === null ? job.companyName : `${score}% profile match`}
			className={cn(
				"relative grid size-12 shrink-0 place-items-center",
				className,
				score === null
					? "text-muted-foreground"
					: score >= 75
						? "text-green-500"
						: score >= 50
							? "text-yellow-500"
							: "text-red-500",
			)}
		>
			<svg
				aria-hidden="true"
				className="absolute inset-0 size-full -rotate-90"
				viewBox="0 0 40 40"
				fill="none"
			>
				<g stroke="currentColor" strokeLinecap="round" strokeWidth="4.5">
					<circle cx="20" cy="20" r="17.5" strokeOpacity={0.2} />
					{score !== null && score > 0 && (
						<circle
							cx="20"
							cy="20"
							r="17.5"
							pathLength="100"
							strokeDasharray={`${score} 100`}
						/>
					)}
				</g>
			</svg>
			<span
				aria-hidden="true"
				className="text-base text-foreground/75"
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				{Array.from(job.companyName)[0]?.toUpperCase()}
			</span>
		</span>
	);
}

/** "Acme · Austin, TX", or just the company when no place is listed. */
export function jobSubtitle(job: JobMatch) {
	return [job.companyName, job.location].filter(Boolean).join(" · ");
}

/** The same for a list. On phones the place gets a line of its own, never cut off. */
export function JobSubtitle({ job }: { job: JobMatch }) {
	return (
		<>
			<span className="max-md:hidden">{jobSubtitle(job)}</span>
			<span className="block truncate md:hidden">{job.companyName}</span>
			{job.location && (
				<span className="block whitespace-normal text-pretty md:hidden">
					{job.location}
				</span>
			)}
		</>
	);
}

function JobFact({
	Icon,
	label,
	value,
}: {
	Icon: typeof Briefcase;
	label: string;
	value: string | null;
}) {
	if (!value) return null;
	return (
		<>
			<dt className="flex items-center gap-2 text-muted-foreground">
				<Icon size={16} className="shrink-0" />
				<span>{label}</span>
			</dt>
			<dd className="text-foreground">{value}</dd>
		</>
	);
}

// The match list has no description, so it is read when a job is opened.
function JobDescription({ jobId }: { jobId: string }) {
	const { size } = useSizeContext();
	const { token } = useSession();
	const loadDescription = useAction(api.dashboard.jobDescription);
	const [text, setText] = useState<string | null>(null);
	const [failed, setFailed] = useState<"error" | "unreachable" | null>(null);
	const [loading, setLoading] = useState(true);
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt loads again.
	useEffect(() => {
		let current = true;
		setLoading(true);
		loadDescription({ sessionToken: token, jobId })
			.then(
				(description) => {
					if (!current) return;
					setText(description ?? "This posting has no description.");
					setFailed(null);
				},
				(error) =>
					current &&
					setFailed(
						errorCode(error) === "unavailable" ? "unreachable" : "error",
					),
			)
			.finally(() => current && setLoading(false));
		return () => {
			current = false;
		};
	}, [loadDescription, token, jobId, attempt]);

	return (
		<section
			aria-busy={loading}
			className="mt-7 flex flex-col gap-1.5 border-t border-border/60 pt-6 pb-4"
		>
			<h3
				className={cn(typeClass("subtitle", size), "text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				About the role
			</h3>
			{loading ? (
				<div className="flex flex-col gap-2 pt-1">
					<Skeleton className="h-4 w-full" />
					<Skeleton className="h-4 w-11/12" />
					<Skeleton className="h-4 w-3/4" />
				</div>
			) : failed ? (
				<div className="pt-1">
					<WentWrong
						unreachable={failed === "unreachable"}
						onRetry={() => setAttempt((count) => count + 1)}
					/>
				</div>
			) : (
				<p
					className={cn(
						typeClass("body", size),
						"whitespace-pre-line break-words leading-relaxed text-muted-foreground",
					)}
				>
					{text}
				</p>
			)}
		</section>
	);
}

interface JobDetailPanelProps {
	match: JobMatch | null;
	applications: Applications;
	/** The chat shows only what there is to check here, never the steps. */
	inChat?: boolean;
}

export function JobDetailPanel({
	match,
	applications,
	inChat = false,
}: JobDetailPanelProps) {
	const { apply, passed, select, stateOf, view } = applications;
	const onClose = () => select(null);
	const { size } = useSizeContext();
	const icons = useIcons();
	const reduceMotion = useReducedMotion() ?? false;
	const jobs = useJobs();
	const GlobeIcon = icons.globe;
	const BackIcon = icons["arrow-left"];
	const CloseIcon = icons.x;
	const state = match ? stateOf(match.id) : null;
	const stage = state?.stage ?? "none";
	/** Why they can never apply to it. The chat has no other place for an old one. */
	const deadEnd = state?.problem?.picture !== undefined;
	// Skipping a job, or putting it off, goes back to its description.
	const showTimeline =
		applications.showTimeline &&
		(inChat
			? stage === "resume" || stage === "form" || deadEnd
			: !canApply(stage));
	const close = useRef(onClose);
	close.current = onClose;

	useEffect(() => {
		if (!match) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (
				e.key === "Escape" &&
				!e.defaultPrevented &&
				!(e.target instanceof Element && e.target.closest('[role="dialog"]'))
			)
				close.current();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [match]);

	return (
		<AnimatePresence>
			{match && (
				<>
					<motion.div
						key="job-panel-backdrop"
						aria-hidden="true"
						onClick={onClose}
						className="fixed inset-0 z-[calc(var(--z-overlay)-2)] bg-black/30 lg:hidden"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0, transition: spring.moderate.exit }}
						transition={spring.moderate}
					/>
					<motion.aside
						key="job-panel"
						aria-label={match.title}
						className={cn(
							"fixed inset-y-0 right-0 z-[calc(var(--z-overlay)-1)] flex w-[380px] max-w-[calc(100vw-24px)] flex-col bg-surface-1 pt-[calc(1rem+env(safe-area-inset-top,0px))] pr-[calc(1.5rem+env(safe-area-inset-right,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pl-6 shadow-surface-4",
							"lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:shrink-0 lg:shadow-none",
						)}
						initial={{ x: reduceMotion ? 0 : 28, opacity: 0 }}
						animate={{ x: 0, opacity: 1 }}
						exit={{
							x: reduceMotion ? 0 : 28,
							opacity: 0,
							transition: spring.moderate.exit,
						}}
						transition={spring.moderate}
					>
						<div
							aria-hidden="true"
							className="pointer-events-none absolute inset-y-0 left-0 w-px"
							style={{
								background:
									"linear-gradient(180deg, transparent 0%, transparent 14%, var(--border) 48%, transparent 82%, transparent 100%)",
							}}
						/>

						<div className="mb-3 flex shrink-0 justify-end">
							{showTimeline && (
								<Button
									size="icon-compact"
									variant="ghost"
									aria-label="Back to job details"
									onClick={() => select(match.id)}
									className="-ml-3 mr-auto size-11 lg:-ml-1.5 lg:size-7 max-lg:[&_svg]:size-6!"
								>
									<BackIcon size={15} strokeWidth={1.6} />
								</Button>
							)}
							<Button
								size="icon-compact"
								variant="ghost"
								type="button"
								onClick={onClose}
								aria-label="Close job details"
								className="-mr-3 flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-80 hover:bg-hover hover:text-foreground active:bg-active active:text-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] lg:-mr-1.5 lg:size-7 max-lg:[&_svg]:size-6!"
							>
								<CloseIcon size={15} strokeWidth={1.6} />
							</Button>
						</div>

						<div
							key={match.id + String(showTimeline)}
							className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1"
						>
							<div className="flex min-w-0 items-center gap-3.5">
								<MatchLogo job={match} className="size-14" />
								<div className="min-w-0">
									<h2
										className={cn(
											typeClass("title", size),
											"truncate text-foreground",
										)}
										style={{ fontVariationSettings: fontWeights.semibold }}
									>
										{match.title}
									</h2>
									<p
										className={cn(
											typeClass("body", size),
											"truncate text-muted-foreground",
										)}
									>
										{jobSubtitle(match)}
									</p>
								</div>
							</div>

							{showTimeline && inChat ? (
								<div className="mt-7 pb-4">
									{deadEnd ? (
										<FailureNote
											job={match}
											problem={state?.problem}
											applicationId={state?.application?.id}
											applications={applications}
										/>
									) : stage === "form" ? (
										<FormReview
											inPanel
											job={match}
											applicationId={stateOf(match.id).application?.id ?? ""}
											applications={applications}
										/>
									) : (
										<ResumeReview
											job={match}
											applicationId={stateOf(match.id).application?.id ?? ""}
											applications={applications}
										/>
									)}
								</div>
							) : showTimeline ? (
								<AnimatePresence initial={false} mode="wait">
									{stage === "sent" ? (
										<ApplicationSuccess
											key="success"
											match={match}
											suggestions={jobs
												.filter(
													(job) =>
														job.id !== match.id &&
														!passed.includes(job.id) &&
														canApply(stateOf(job.id).stage),
												)
												.slice(0, 2)}
											onSelect={select}
											onApply={apply}
										/>
									) : (
										<motion.div
											key="activity"
											className="mt-7 pb-4"
											exit={{ opacity: 0, transition: spring.moderate.exit }}
										>
											<ApplicationTimeline
												job={match}
												applications={applications}
											/>
										</motion.div>
									)}
								</AnimatePresence>
							) : (
								<>
									<div className="mt-5 flex flex-wrap items-center gap-2">
										{(match.companyType || match.companySize) && (
											<p
												className={cn(
													typeClass("body", size),
													"text-muted-foreground",
												)}
											>
												{[match.companyType, match.companySize]
													.filter(Boolean)
													.join(" · ")}
											</p>
										)}
										{match.url && (
											<Button
												size="compact"
												variant="ghost"
												leadingIcon={GlobeIcon}
												render={
													// biome-ignore lint/a11y/useAnchorContent: Button puts its label inside.
													<a
														href={match.url}
														target="_blank"
														rel="noopener noreferrer"
													/>
												}
											>
												View posting
											</Button>
										)}
									</div>

									<dl
										className={cn(
											typeClass("subtitle", size),
											"mt-7 grid grid-cols-[112px_1fr] items-center gap-x-4 gap-y-3",
										)}
									>
										<JobFact
											Icon={Briefcase}
											label="Type"
											value={match.employmentType}
										/>
										<JobFact
											Icon={SignalHigh}
											label="Level"
											value={match.level}
										/>
										<JobFact
											Icon={MapPin}
											label="Workplace"
											value={match.workplaceType}
										/>
									</dl>

									<JobDescription jobId={match.id} />
								</>
							)}
						</div>

						{!showTimeline && applications.rows && (
							<div className="shrink-0 pt-4">
								<ApplicationAction
									fullWidth
									state={stateOf(match.id)}
									onPress={() => apply(match.id)}
									onView={
										!inChat
											? () => applications.open(match.id)
											: view && deadEnd
												? () => view(match.id)
												: undefined
									}
								/>
							</div>
						)}
					</motion.aside>
				</>
			)}
		</AnimatePresence>
	);
}

function ApplicationSuccess({
	match,
	suggestions,
	onSelect,
	onApply,
}: {
	match: JobMatch;
	suggestions: JobMatch[];
	onSelect: (id: string) => void;
	onApply: (id: string) => void;
}) {
	const reduced = useReducedMotion();
	const [expanded, setExpanded] = useState(false);
	const [keyboardToggle, setKeyboardToggle] = useState(false);
	const instantHeight = keyboardToggle || reduced;
	const fade = {
		duration: keyboardToggle
			? 0
			: reduced
				? spring.fast.duration
				: expanded
					? spring.moderate.duration
					: spring.moderate.exit.duration,
		ease: [0.23, 1, 0.32, 1] as const,
	};
	return (
		<motion.section
			aria-label="Application submitted"
			className="mt-7 border-t border-border/60 pb-5"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={spring.moderate}
		>
			<div className="flex flex-col items-center py-10 text-center">
				<div
					aria-hidden="true"
					className="relative mb-5 grid size-16 place-items-center"
				>
					{!reduced &&
						Array.from({ length: 14 }, (_, i) => {
							const angle = (i * Math.PI) / 7;
							const distance = i % 2 === 0 ? 68 : 52;
							return (
								<motion.span
									key={angle}
									className={cn(
										"absolute h-2 w-1 rounded-full",
										["bg-yellow-500", "bg-green-500", "bg-violet-500"][i % 3],
									)}
									initial={{ opacity: 0, x: 0, y: 0 }}
									animate={{
										opacity: [0, 1, 1, 0],
										x: Math.cos(angle) * distance,
										y: Math.sin(angle) * distance,
										rotate: i * 53,
									}}
									transition={{
										duration: spring.slow.duration * 2,
										ease: "easeOut",
										delay: spring.fast.duration,
									}}
								/>
							);
						})}
					<motion.div
						className="relative"
						initial={reduced ? false : { scale: 0.9, y: 6, opacity: 0 }}
						animate={{ scale: 1, y: 0, opacity: 1 }}
						transition={spring.slow}
					>
						<CompletedMark size={64} />
					</motion.div>
				</div>
				<output
					className="text-xl tracking-tight"
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					Application submitted
				</output>
				<Button
					variant="secondary"
					className="mt-4"
					aria-expanded={expanded}
					onClick={(event) => {
						setKeyboardToggle(event.detail === 0);
						setExpanded((prev) => !prev);
					}}
				>
					{expanded ? "Hide application" : "View application"}
				</Button>
				<motion.div
					initial={false}
					inert={!expanded}
					aria-hidden={!expanded}
					className="w-full overflow-clip"
					animate={{ height: expanded ? "auto" : 0, opacity: expanded ? 1 : 0 }}
					transition={{
						height: instantHeight
							? { duration: 0 }
							: expanded
								? spring.moderate
								: fade,
						opacity: fade,
					}}
				>
					<dl className="pt-6 grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-left text-sm [&_dt]:text-muted-foreground [&_dd]:text-right">
						<dt>Role</dt>
						<dd>{match.title}</dd>
						<dt>Company</dt>
						<dd>{match.companyName}</dd>
					</dl>
				</motion.div>
			</div>
			{suggestions.length > 0 && (
				<div className="border-t border-border/60 pt-5">
					<h3
						className="mb-3 text-base"
						style={{ fontVariationSettings: fontWeights.semibold }}
					>
						More matches
					</h3>
					<CardGroup orientation="inline">
						{suggestions.map((job) => (
							<Card
								key={job.id}
								onClick={() => onSelect(job.id)}
								label={`View ${job.title} at ${job.companyName}`}
								className="px-1"
							>
								<MatchLogo job={job} className="size-11" />
								<CardHeader>
									<CardTitle>{job.title}</CardTitle>
									<CardDescription>{jobSubtitle(job)}</CardDescription>
								</CardHeader>
								<CardFooter>
									<ApplicationAction
										state={{ stage: "none" }}
										onPress={() => onApply(job.id)}
									/>
								</CardFooter>
							</Card>
						))}
					</CardGroup>
				</div>
			)}
		</motion.section>
	);
}
