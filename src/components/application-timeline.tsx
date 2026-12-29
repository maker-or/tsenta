import { usePostHog } from "@posthog/react";
import { motion, useReducedMotion } from "motion/react";
import { type CSSProperties, useContext } from "react";
import {
	DetailsReview,
	FailureNote,
	FormReview,
	ResumeReview,
	StopApplying,
} from "@/components/application-review";
import type { JobMatch } from "@/components/dashboard-data";
import { useMoodTask } from "@/components/mood";
import { SessionContext } from "@/components/session";
import { TsentaMark } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import { ThinkingStep } from "@/components/ui/thinking-steps";
import {
	type ApplicationState,
	type Applications,
	canApply,
	canStartAgain,
	isWorking,
	needsPerson,
} from "@/components/use-applications";
import { IconProvider } from "@/lib/icon-context";
import { keylineIcons } from "@/lib/icons-keyline";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { openTsenta } from "@/lib/tsenta-site";
import { cn } from "@/lib/utils";

type StepId =
	| "starting"
	| "details"
	| "tailoring"
	| "resume"
	| "filling"
	| "form"
	| "sending";

/** While it is happening, and once it is done. */
const STEPS: Record<StepId, readonly [string, string]> = {
	starting: ["Getting your details ready", "Your details are ready"],
	details: ["Your details are needed", "Your details are ready"],
	tailoring: ["Tailoring your resume", "Tailored your resume"],
	resume: ["Your new resume is ready", "You approved your resume"],
	filling: ["Filling in the application", "Filled in the application"],
	form: ["Check your answers", "You checked your answers"],
	sending: ["Sending your application", "Sent your application"],
};

// One pass of the highlight across the step that is running.
const STEP_MS = 2400;
const SETTLE_EASE = [0.23, 1, 0.32, 1] as const;

/** Where it is, in the words used everywhere. Null when they can just apply. */
function statusOf({ stage, problem }: ApplicationState) {
	if (stage === "none") return null;
	if (stage === "skipped") return "Skipped";
	if (needsPerson(stage)) return "Needs you";
	if (isWorking(stage)) return "Applying";
	if (stage === "sent") return "Applied";
	if (stage === "other") return "In progress";
	if (problem?.needsResume) return "Needs a resume";
	if (problem?.picture === "closed") return "Closed";
	if (problem?.picture === "unsupported") return "Not supported";
	return problem?.picture === "coins" ? "Out of coins" : "Not sent";
}

/** A status, which never looks like something to press. */
export function ApplicationStatus({
	state,
	className,
}: {
	state: ApplicationState;
	className?: string;
}) {
	const { size } = useSizeContext();
	const { stage } = state;
	const tint =
		stage === "sent"
			? "text-green-700 dark:text-green-300"
			: "text-muted-foreground";
	return (
		<span
			className={cn(
				typeClass("body", size),
				"whitespace-nowrap",
				tint,
				className,
			)}
		>
			{statusOf(state)}
		</span>
	);
}

/** Where a job's application is, and the one thing to do about it, if any. */
export function ApplicationAction({
	state,
	onPress,
	onView,
	fullWidth = false,
	short = false,
}: {
	state: ApplicationState;
	/** Applies, applies again, or goes to what needs them. */
	onPress: () => void;
	/** Shows how it is going, where there is a place for that. */
	onView?: () => void;
	fullWidth?: boolean;
	/** Leaves room for the job beside it on a phone. */
	short?: boolean;
}) {
	const { stage, problem } = state;
	const posthog = usePostHog();
	// The components page has no token.
	const token = useContext(SessionContext)?.token;
	const fresh = canApply(stage);
	const action = fresh
		? "Apply"
		: needsPerson(stage)
			? "Continue"
			: canStartAgain(state)
				? problem?.needsResume
					? "Continue"
					: "Apply again"
				: problem?.picture === "coins"
					? "Upgrade"
					: onView && "View application";
	return (
		<div
			className={cn(
				"flex items-center",
				fullWidth ? "flex-col gap-3" : "gap-2.5",
			)}
		>
			{/* Beside Continue, "Needs you" was pressed as if it were the button. */}
			{!fresh && !needsPerson(stage) && (
				<ApplicationStatus
					state={state}
					// The button says enough when there is no room for both.
					className={cn(short && action && "max-md:hidden")}
				/>
			)}
			{action && (
				<Button
					variant="secondary"
					size={fullWidth ? "default" : "compact"}
					onClick={
						action === "Upgrade"
							? () => {
									if (token) {
										posthog.capture("upgrade_clicked", {
											source: "job_action",
										});
									}
									openTsenta("pricing");
								}
							: action === "View application"
								? onView
								: onPress
					}
					className={cn(
						"border border-border text-foreground [--tint:transparent] [--tint-hover:color-mix(in_oklab,var(--color-green-500)_16%,transparent)] hover:border-green-500/35 hover:text-[color:color-mix(in_oklab,var(--color-green-500)_62%,var(--foreground))] focus-visible:border-green-500/35 focus-visible:text-[color:color-mix(in_oklab,var(--color-green-500)_62%,var(--foreground))] focus-visible:[--tint:var(--tint-hover)]",
						fullWidth && "h-11 w-full rounded-full",
					)}
				>
					{action}
				</Button>
			)}
		</div>
	);
}

function BrandedProgress() {
	return (
		<span
			aria-hidden="true"
			className="relative grid size-5 place-items-center text-yellow-500"
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 20 20"
				fill="none"
				className="absolute inset-0 size-full motion-safe:animate-spin"
				stroke="currentColor"
				strokeWidth="2.2"
			>
				<circle cx="10" cy="10" r="8.5" opacity=".25" />
				<circle
					cx="10"
					cy="10"
					r="8.5"
					strokeDasharray="35 54"
					strokeLinecap="round"
				/>
			</svg>
			<span className="grid size-3.5 place-items-center rounded-full bg-yellow-500 text-yellow-100">
				<TsentaMark className="w-2.5" />
			</span>
		</span>
	);
}

export function CompletedMark({ size = 20 }: { size?: number }) {
	return (
		<span
			aria-hidden="true"
			style={{ width: size, height: size }}
			className="grid shrink-0 place-items-center rounded-full bg-green-500 text-green-100"
		>
			<TsentaMark className="w-[56%]" />
		</span>
	);
}

// Single confirmation pulse converts the arriving right-to-left shimmer into the settled marker.
function MarkerBurst({ tone }: { tone: "green" | "orange" }) {
	const reduced = useReducedMotion();
	if (reduced) return null;
	return (
		<motion.span
			aria-hidden="true"
			initial={{ opacity: 0.45, scale: 0.92 }}
			animate={{ opacity: 0, scale: 1.75 }}
			transition={{ duration: 0.36, ease: SETTLE_EASE }}
			className={cn(
				"pointer-events-none absolute inset-0 rounded-full ring-2",
				tone === "green" ? "ring-green-500/70" : "ring-orange-500/70",
			)}
		/>
	);
}

function CompletedStepMark() {
	const reduced = useReducedMotion();
	return (
		<span className="relative grid size-5 shrink-0 place-items-center">
			<MarkerBurst tone="green" />
			<motion.span
				initial={{ opacity: 0, scale: reduced ? 1 : 0.85 }}
				animate={{ opacity: 1, scale: 1 }}
				transition={spring.moderate}
				className="grid size-5 place-items-center"
			>
				<CompletedMark />
			</motion.span>
		</span>
	);
}

function ReviewStepMark() {
	const reduced = useReducedMotion();
	return (
		<span className="relative grid size-5 shrink-0 place-items-center">
			<MarkerBurst tone="orange" />
			<motion.span
				aria-hidden="true"
				initial={{ opacity: 0, scale: reduced ? 1 : 0.85 }}
				animate={{ opacity: 1, scale: 1 }}
				transition={spring.moderate}
				className="grid size-5 place-items-center rounded-full bg-orange-500 text-orange-100"
			>
				<TsentaMark className="w-[56%]" />
			</motion.span>
		</span>
	);
}

const activityIcons = {
	...keylineIcons,
	loader: BrandedProgress,
	"circle-alert": ReviewStepMark,
	check: CompletedStepMark,
};

/** The steps up to where it is now. An employer's form that can't pause has fewer. */
function stepsFor({ stage, application }: ApplicationState): StepId[] {
	const review: StepId[] = application?.pausesOnForm
		? ["filling", "form"]
		: stage === "form"
			? ["form"]
			: [];
	const all: StepId[] = [
		stage === "starting" ? "starting" : "details",
		"tailoring",
		"resume",
		...review,
		"sending",
	];
	const now = all.indexOf(stage as StepId);
	return now < 0 ? all : all.slice(0, now + 1);
}

/** One job's application, wherever it is: the panel, or a reply from Mochi. */
export function ApplicationTimeline({
	job,
	applications,
}: {
	job: JobMatch;
	applications: Applications;
}) {
	const reduced = useReducedMotion();
	const state = applications.stateOf(job.id);
	const { stage, application, problem } = state;
	useMoodTask("apply", {
		id: job.id,
		// Each set of questions they answer is a step further.
		step:
			stage === "details"
				? `details, ${applications.details?.groups.length ?? 0} left`
				: stage,
		theirs: needsPerson(stage),
		failed: stage === "failed" || stage === "problem",
		over: canApply(stage),
	});
	if (canApply(stage)) return null;
	if (stage === "failed" || stage === "problem") {
		return (
			<FailureNote
				job={job}
				problem={problem}
				applicationId={application?.id}
				applications={applications}
			/>
		);
	}
	if (stage === "other") {
		return (
			<p className="text-muted-foreground">
				{application?.status ?? "In progress"}. Open Tsenta to carry on with
				this one.
			</p>
		);
	}
	const steps = stepsFor(state);
	const waiting = needsPerson(stage);
	const review = { job, applications, applicationId: application?.id ?? "" };

	return (
		<motion.section
			aria-label="Application activity"
			exit={{
				opacity: 0,
				y: reduced ? 0 : -6,
				transition: spring.moderate.exit,
			}}
			initial={{ opacity: 0, y: reduced ? 0 : 6 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
			style={{ "--step-ms": `${STEP_MS}ms` } as CSSProperties}
		>
			<output className="sr-only">
				{STEPS[steps[steps.length - 1]][stage === "sent" ? 1 : 0]}
			</output>
			<IconProvider icons={activityIcons}>
				<div>
					{steps.map((step, index) => {
						const last = index === steps.length - 1;
						const active = last && stage !== "sent";
						return (
							<div
								key={step === "starting" ? "details" : step}
								data-application-step={
									!active ? "complete" : waiting ? "review" : "active"
								}
							>
								<ThinkingStep
									label={STEPS[step][active ? 0 : 1]}
									icon={!active ? "check" : waiting ? "circle-alert" : "loader"}
									status={active && !waiting ? "active" : "complete"}
									isLast={last}
									delay={0}
									className="application-step"
								/>
							</div>
						);
					})}
				</div>
			</IconProvider>
			{application && (stage === "tailoring" || stage === "filling") && (
				<div className="mt-4 -ml-3 flex flex-col items-start gap-2">
					<StopApplying
						applicationId={application.id}
						applications={applications}
					/>
				</div>
			)}
			{waiting && (
				<div className="mt-4">
					{stage === "details" && <DetailsReview applications={applications} />}
					{stage === "resume" && <ResumeReview {...review} />}
					{stage === "form" && <FormReview {...review} />}
				</div>
			)}
		</motion.section>
	);
}
