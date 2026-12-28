import { usePostHog } from "@posthog/react";
import { useAction } from "convex/react";
import { type ReactNode, useContext, useMemo, useRef, useState } from "react";
import { AddOnTsenta } from "@/components/add-on-tsenta";
import {
	FailureNote,
	Note,
	Problem,
	useDecision,
	useReview,
	WentWrong,
} from "@/components/application-review";
import { MochiWaiting } from "@/components/cant-reach-tsenta";
import { ChatText } from "@/components/chat-row";
import type { JobMatch } from "@/components/dashboard-data";
import { MatchLogo } from "@/components/job-detail-panel";
import {
	QuestionSteps,
	StartsUnsentContext,
	UnsentAnswers,
} from "@/components/question-steps";
import { errorMessage, useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type {
	ApplicationState,
	Applications,
	FormDraft,
} from "@/components/use-applications";
import { useTouchPrimary } from "@/hooks/use-touch-primary";
import { type FormAnswers, isEmpty } from "@/lib/inline-form";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";

/**
 * Something to look at in the side panel. Grayed out once it is dealt with. On touch
 * the whole card opens it, and on phones its buttons go under the words.
 */
function StepCard({
	job,
	title,
	done,
	onOpen,
	children,
}: {
	job: JobMatch;
	title: string;
	/** How it was dealt with. */
	done?: string;
	onOpen?: () => void;
	children?: ReactNode;
}) {
	const { size } = useSizeContext();
	const isTouch = useTouchPrimary();
	const stacks = done === undefined;
	return (
		<CardGroup orientation="inline" fluidHover={false}>
			<Card
				className={cn(
					"px-2.5 transition-opacity duration-200",
					stacks &&
						"max-md:grid max-md:grid-cols-[auto_minmax(0,1fr)] max-md:gap-y-0 max-md:pb-3",
				)}
				disabled={done !== undefined}
				label={title}
				onClick={isTouch ? onOpen : undefined}
			>
				<MatchLogo job={job} />
				<CardHeader>
					<CardTitle>{title}</CardTitle>
					<CardDescription className={typeClass("body", size)}>
						{job.companyName}
					</CardDescription>
				</CardHeader>
				<CardFooter
					className={cn(
						stacks && "max-md:col-start-2 max-md:ml-0 max-md:gap-2",
					)}
				>
					{done ? (
						<span
							className={cn(
								typeClass("body", size),
								"whitespace-nowrap text-muted-foreground",
							)}
						>
							{done}
						</span>
					) : (
						children
					)}
				</CardFooter>
			</Card>
		</CardGroup>
	);
}

/** What Tsenta needs before it can apply anywhere, one question at a time. */
function DetailsStep({ applications }: { applications: Applications }) {
	const { details, answerDetails, checkDetails, putAside } = applications;
	const [given, setGiven] = useState<FormAnswers>({});
	const startsUnsent = useContext(StartsUnsentContext);
	const [problem, setProblem] = useState<string | null>(
		startsUnsent ? "Tsenta couldn’t save that. Try again." : null,
	);
	const groups = details?.groups;
	const fields = useMemo(
		() => groups?.flatMap((group) => group.fields) ?? [],
		[groups],
	);
	if (!details) return null;
	if (!fields.length) {
		return (
			<AddOnTsenta
				items={details.unknown}
				place="your profile"
				onAdded={async () => {
					setProblem(null);
					try {
						await checkDetails();
					} catch (error) {
						setProblem(errorMessage(error));
					}
				}}
			>
				<Button variant="ghost" size="compact" onClick={putAside}>
					Not now
				</Button>
				<Problem>{problem}</Problem>
			</AddOnTsenta>
		);
	}

	async function save(answers: FormAnswers) {
		setGiven(answers);
		setProblem(null);
		try {
			// The last one starts the application.
			for (const group of details?.groups ?? []) {
				const own = group.fields.flatMap(({ label }) =>
					answers[label] === undefined ? [] : [[label, answers[label]]],
				);
				await answerDetails(group, JSON.stringify(Object.fromEntries(own)));
			}
		} catch (error) {
			setProblem(errorMessage(error));
		}
	}

	if (problem) {
		return (
			<UnsentAnswers
				problem={problem}
				onRetry={() => save(given)}
				onChange={() => {
					setGiven({});
					setProblem(null);
				}}
			/>
		);
	}
	// Answered, and on its way to Tsenta.
	const open = fields.some(
		(field) => !field.optional && given[field.label] === undefined,
	);
	if (!open) return <MochiWaiting on={{ key: "details" }} />;
	return (
		<QuestionSteps
			keepAs="details"
			key={fields.map((field) => field.label).join()}
			fields={fields}
			skipLabel="Not now"
			onSkip={putAside}
			onComplete={save}
		/>
	);
}

/** Only what Mochi couldn't fill in, then a last card to check or send it. */
function FormStep({
	job,
	applicationId,
	applications,
}: {
	job: JobMatch;
	applicationId: string;
	applications: Applications;
}) {
	const { token } = useSession();
	const posthog = usePostHog();
	const { data, error, unreachable, reload, recheck } = useReview(
		useAction(api.applications.form),
		applicationId,
	);
	const submit = useAction(api.applications.submit);
	const { doing, problem, unchecked, decide, skip } = useDecision(
		applications,
		reload,
	);
	const { drafts, setDraft } = applications;
	const draft = drafts[applicationId];
	const answers: FormDraft = {
		...Object.fromEntries(
			data?.fields.map((field) => [field.label, field.initial]) ?? [],
		),
		...draft,
	};
	// What is asked stays the same while it is being answered.
	const asked = JSON.stringify(
		data?.fields
			.filter((field) => !field.optional && isEmpty(answers[field.label]))
			.map((field) => field.label) ?? [],
	);
	const missing = useMemo(() => {
		const labels: string[] = JSON.parse(asked);
		return data?.fields.filter(({ label }) => labels.includes(label)) ?? [];
	}, [data, asked]);
	// An answer cleared in the panel is being changed there, not asked again here.
	const inPanel =
		applications.showTimeline && applications.selectedMatchId === job.id;
	if (unchecked) return unchecked;
	if (error) return <WentWrong unreachable={unreachable} onRetry={reload} />;
	if (!data) return <MochiWaiting on={{ key: "form" }} />;
	const { blocked, seen } = data;
	const skipButton = (
		<Button
			variant="ghost"
			size="compact"
			className="self-start"
			loading={doing === "skip"}
			disabled={doing !== null}
			onClick={() => skip(applicationId)}
		>
			Skip this job
		</Button>
	);

	if (blocked.length > 0) {
		return (
			<>
				<AddOnTsenta
					items={blocked}
					place={`your application to ${job.companyName}`}
					onAdded={recheck}
				>
					{skipButton}
				</AddOnTsenta>
				<Problem>{problem}</Problem>
			</>
		);
	}
	if (missing.length > 0 && !inPanel) {
		return (
			<>
				<ChatText from="mochi">
					{missing.length === 1
						? "Just one question I can’t answer for you."
						: `Just ${missing.length} questions I can’t answer for you.`}
				</ChatText>
				<QuestionSteps
					keepAs={`form-${applicationId}`}
					fields={missing}
					skipLabel="Skip this job"
					skipping={doing === "skip"}
					onSkip={() => skip(applicationId)}
					onComplete={(answers) =>
						setDraft(applicationId, { ...draft, ...answers })
					}
				/>
				<Problem>{problem}</Problem>
			</>
		);
	}
	return (
		<>
			<ChatText from="mochi">
				Ready to go. Check it first, or send it to {job.companyName}.
			</ChatText>
			<StepCard
				job={job}
				title="Your application"
				onOpen={doing === null ? () => applications.open(job.id) : undefined}
			>
				<Button
					variant="ghost"
					size="compact"
					// Under the title on phones, so its words line up with it.
					className="max-md:-ml-3"
					disabled={doing !== null}
					onClick={() => applications.open(job.id)}
				>
					Review
				</Button>
				<Button
					size="compact"
					loading={doing === "yes"}
					disabled={doing !== null || missing.length > 0}
					onClick={() =>
						decide("yes", async () => {
							await submit({
								sessionToken: token,
								applicationId,
								seen,
								answers: JSON.stringify(answers),
							});
							// The components page has no token.
							if (token) {
								posthog.capture("application_submitted", {
									application_id: applicationId,
									surface: "chat",
								});
							}
						})
					}
				>
					Send
				</Button>
			</StepCard>
			{skipButton}
			<Problem>{problem}</Problem>
		</>
	);
}

/**
 * One job's application as part of a single reply: each step comes under the
 * last, and a finished one stays, grayed out.
 */
export function ApplicationSteps({
	job,
	state: { stage, application, problem },
	asks,
	applications,
}: {
	job: JobMatch;
	state: ApplicationState;
	/** This is where the questions that hold up several jobs are asked. */
	asks: boolean;
	applications: Applications;
}) {
	// Tsenta's last word on a failed or skipped one doesn't say how far it got.
	const reached = useRef({ resume: false, form: false });
	if (stage === "starting" || stage === "tailoring") {
		reached.current = { resume: false, form: false };
	} else if (stage === "form") {
		reached.current = { resume: true, form: true };
	} else if (stage === "resume" || stage === "filling") {
		reached.current.resume = true;
	}
	const stopped = stage === "failed" || stage === "skipped";
	const resumeDone =
		["filling", "form", "sending", "sent"].includes(stage) ||
		(stopped && reached.current.resume);
	const onWay = stage === "sending" || stage === "sent";
	const formDone =
		(onWay && application?.pausesOnForm === true) ||
		(stopped && reached.current.form);

	return (
		<>
			{stage === "details" && asks && (
				<>
					{!!applications.details?.groups.length && (
						<ChatText from="mochi">
							I need a few details from you first.
						</ChatText>
					)}
					<DetailsStep applications={applications} />
				</>
			)}
			{(stage === "resume" || resumeDone) && (
				<>
					<ChatText from="mochi">Your tailored resume is ready.</ChatText>
					<StepCard
						job={job}
						title="Tailored resume"
						onOpen={() => applications.open(job.id)}
						done={
							stage === "resume"
								? undefined
								: stage === "skipped" && !reached.current.form
									? "Skipped"
									: "Approved"
						}
					>
						<Button
							size="compact"
							aria-label={`Open the resume for ${job.title} at ${job.companyName}`}
							onClick={() => applications.open(job.id)}
						>
							Open
						</Button>
					</StepCard>
				</>
			)}
			{(stage === "form" || formDone) && (
				<ChatText from="mochi">I filled in the application.</ChatText>
			)}
			{stage === "form" && application && (
				<FormStep
					job={job}
					applicationId={application.id}
					applications={applications}
				/>
			)}
			{formDone && (
				<StepCard
					job={job}
					title="Your application"
					done={stage === "skipped" ? "Skipped" : "Approved"}
				/>
			)}
			{stage === "sent" && (
				<ChatText from="mochi">
					Sent! {job.companyName} has your application.
				</ChatText>
			)}
			{(stage === "failed" || stage === "problem") && (
				<FailureNote
					job={job}
					problem={problem}
					applicationId={application?.id}
					applications={applications}
				/>
			)}
			{stage === "other" && (
				<Note>
					{application?.status ?? "In progress"}. Open Tsenta to carry on with
					this one.
				</Note>
			)}
		</>
	);
}
