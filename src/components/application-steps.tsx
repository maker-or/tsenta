import { useAction } from "convex/react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import {
	FailureNote,
	Note,
	Problem,
	useDecision,
	useReview,
} from "@/components/application-review";
import { ChatText } from "@/components/chat-row";
import type { JobMatch } from "@/components/dashboard-data";
import { MatchLogo } from "@/components/job-detail-panel";
import { LoadError } from "@/components/load-error";
import { MochiThinking } from "@/components/mochi-thinking";
import { QuestionSteps } from "@/components/question-steps";
import { errorMessage, useSession } from "@/components/session";
import { Badge } from "@/components/ui/badge";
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
import { type FormAnswers, isEmpty } from "@/lib/inline-form";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { api } from "../../convex/_generated/api";

/** Something to look at in the side panel. Grayed out once it is dealt with. */
function StepCard({
	job,
	title,
	done,
	children,
}: {
	job: JobMatch;
	title: string;
	/** How it was dealt with. */
	done?: string;
	children?: ReactNode;
}) {
	const { size } = useSizeContext();
	return (
		<CardGroup orientation="inline" fluidHover={false}>
			<Card
				className="px-2.5 transition-opacity duration-200"
				disabled={done !== undefined}
			>
				<MatchLogo job={job} />
				<CardHeader>
					<CardTitle>{title}</CardTitle>
					<CardDescription className={typeClass("body", size)}>
						{job.companyName}
					</CardDescription>
				</CardHeader>
				<CardFooter>
					{done ? <Badge color="gray">{done}</Badge> : children}
				</CardFooter>
			</Card>
		</CardGroup>
	);
}

/** What Tsenta needs before it can apply anywhere, one question at a time. */
function DetailsStep({ applications }: { applications: Applications }) {
	const { details, answerDetails, dropDetails } = applications;
	const [given, setGiven] = useState<FormAnswers>({});
	const [problem, setProblem] = useState<string | null>(null);
	const groups = details?.groups;
	const fields = useMemo(
		() => groups?.flatMap((group) => group.fields) ?? [],
		[groups],
	);
	if (!details) return null;
	if (!fields.length) {
		return (
			<div className="flex flex-col items-start gap-3">
				<Note>
					Tsenta also needs: {details.unknown.join(", ")}. Add it to your
					profile on Tsenta, then apply again.
				</Note>
				<Button variant="secondary" size="compact" onClick={dropDetails}>
					Got it
				</Button>
			</div>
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
			<div className="flex flex-col items-start gap-3">
				<Problem>{problem}</Problem>
				<div className="flex gap-2">
					<Button size="compact" onClick={() => save(given)}>
						Try again
					</Button>
					<Button
						variant="ghost"
						size="compact"
						onClick={() => {
							setGiven({});
							setProblem(null);
						}}
					>
						Change my answers
					</Button>
				</div>
			</div>
		);
	}
	// Answered, and on its way to Tsenta.
	const open = fields.some(
		(field) => !field.optional && given[field.label] === undefined,
	);
	if (!open) return <MochiThinking />;
	return (
		<QuestionSteps
			key={fields.map((field) => field.label).join()}
			fields={fields}
			skipLabel="Not now"
			onSkip={dropDetails}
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
	const { data, error, reload } = useReview(
		useAction(api.applications.form),
		applicationId,
	);
	const submit = useAction(api.applications.submit);
	const { doing, problem, decide, skip } = useDecision(applications, reload);
	const { drafts, setDraft } = applications;
	const draft = drafts[applicationId];
	const answers: FormDraft = {
		...Object.fromEntries(
			data?.fields.map((field) => [field.label, field.initial]) ?? [],
		),
		...draft,
	};
	// What is asked stays the same while it is being answered.
	const asked =
		data?.fields
			.filter((field) => !field.optional && isEmpty(answers[field.label]))
			.map((field) => field.label)
			.join("\n") ?? "";
	const missing = useMemo(
		() =>
			data?.fields.filter((field) => asked.split("\n").includes(field.label)) ??
			[],
		[data, asked],
	);
	// An answer cleared in the panel is being changed there, not asked again here.
	const inPanel =
		applications.showTimeline && applications.selectedMatchId === job.id;
	if (error) return <LoadError message={error} onRetry={reload} />;
	if (!data) return <MochiThinking />;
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
				<Note>
					This form also needs something you can only add on Tsenta:{" "}
					{blocked.join(", ")}.
				</Note>
				{skipButton}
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
			<StepCard job={job} title="Your application">
				<Button
					variant="ghost"
					size="compact"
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
						decide("yes", () =>
							submit({
								sessionToken: token,
								applicationId,
								seen,
								answers: JSON.stringify(answers),
							}),
						)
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
					<ChatText from="mochi">I need a few details from you first.</ChatText>
					<DetailsStep applications={applications} />
				</>
			)}
			{(stage === "resume" || resumeDone) && (
				<>
					<ChatText from="mochi">Your tailored resume is ready.</ChatText>
					<StepCard
						job={job}
						title="Tailored resume"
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
