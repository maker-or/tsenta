import { useEffect, useState } from "react";
import { StopApplying } from "@/components/application-review";
import { ApplicationSteps } from "@/components/application-steps";
import { ApplicationAction } from "@/components/application-timeline";
import type { Waiting } from "@/components/cant-reach-tsenta";
import { ChatRow, ChatText, OWN_HOVER } from "@/components/chat-row";
import type { JobMatch } from "@/components/dashboard-data";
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
import { MessageScrollerItem } from "@/components/ui/message-scroller";
import {
	type ApplicationState,
	type Applications,
	canApply,
	canStartAgain,
	isWorking,
	needsPerson,
} from "@/components/use-applications";
import { jobName } from "@/lib/apply-press";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

type Stage = ApplicationState["stage"];

const SHOWN_JOBS = 5;
/** The longest a question waits for Mochi to finish a sentence. */
const HOLD_MS = 5_000;

const nameOf = (job: JobMatch) => `${job.title} at ${job.companyName}`;
/** Where the chat asks about a job, so its button can lead there. */
const placeOf = (jobId: string) => `application-${jobId}`;

/** What Mochi already has to show for an application, besides thinking. */
const hasSteps = (stage: Stage) =>
	!["none", "starting", "tailoring"].includes(stage);

/**
 * Applications as the chat shows them: all of one is part of a single reply, the
 * one to pressing Apply. Work in the background shows only as Mochi thinking.
 */
export function useChatApplications({
	applications,
	jobs,
	pressed,
	lastTurn,
	messageCount,
	replying,
	onApply,
	onFindSimilar,
}: {
	applications: Applications;
	/** Every job this chat has shown. */
	jobs: Map<string, JobMatch>;
	/** The message each job's Apply button last sent, by its place in the chat. */
	pressed: Map<string, number>;
	/** The place of the person's last message. */
	lastTurn: number;
	/** Undefined while the chat is loading. */
	messageCount: number | undefined;
	/** Mochi is writing. */
	replying: boolean;
	/** Tells Mochi which job they pressed Apply on. */
	onApply: (job: JobMatch) => void;
	onFindSimilar: (job: JobMatch) => void;
}) {
	const { stateOf, begin, select, open, showTimeline, selectedMatchId } =
		applications;
	const all = [...jobs.values()].map((job) => ({
		job,
		state: stateOf(job.id),
	}));

	// One that was started somewhere else has no message here. It gets a row where
	// the chat was when it was first seen going.
	const [placed, setPlaced] = useState<Record<string, number>>({});
	const unplaced = all.find(
		({ job, state: { stage } }) =>
			(isWorking(stage) || needsPerson(stage)) &&
			!pressed.has(job.id) &&
			placed[job.id] === undefined,
	)?.job.id;
	useEffect(() => {
		if (unplaced === undefined || messageCount === undefined || replying)
			return;
		setPlaced((old) => ({ ...old, [unplaced]: messageCount }));
	}, [unplaced, messageCount, replying]);

	// A new question comes after what Mochi is saying, so the words don't push it
	// down once someone is answering it.
	const waiting = all.filter(({ state }) => needsPerson(state.stage));
	const [asked, setAsked] = useState("");
	const keyOf = (id: string, stage: Stage) => `${id}:${stage}`;
	const asking = waiting
		.map(({ job, state }) => keyOf(job.id, state.stage))
		.join(" ");
	useEffect(() => {
		if (asking === asked) return;
		const timer = window.setTimeout(
			() => setAsked(asking),
			replying ? HOLD_MS : 0,
		);
		return () => window.clearTimeout(timer);
	}, [asking, asked, replying]);
	const isHeld = (id: string, stage: Stage) =>
		needsPerson(stage) && !asked.split(" ").includes(keyOf(id, stage));

	// Questions that hold up several jobs are asked once, for the newest.
	const turnOf = (id: string) => pressed.get(id) ?? placed[id] ?? -1;
	const asker = waiting
		.filter(({ state }) => state.stage === "details")
		.reduce<string | undefined>(
			(best, { job }) =>
				best === undefined || turnOf(job.id) >= turnOf(best) ? job.id : best,
			undefined,
		);

	// Once it is approved, sent or skipped, the panel has nothing left to show.
	const [opened, setOpened] = useState<Stage | null>(null);
	const reviewed =
		showTimeline &&
		selectedMatchId !== null &&
		stateOf(selectedMatchId).stage !== opened;
	useEffect(() => {
		if (reviewed) select(null);
	}, [reviewed, select]);

	function goTo(id: string) {
		select(null);
		// A jump, since the chat's own following cancels a glide.
		document
			.getElementById(placeOf(id))
			?.scrollIntoView({ block: "center", behavior: "instant" });
	}

	const chat: Applications = {
		...applications,
		findSimilar(job) {
			// On a phone the panel would cover the answer.
			select(null);
			onFindSimilar(job);
		},
		view(id: string) {
			// This chat may say it already, further up.
			if (pressed.has(id) || placed[id] !== undefined) goTo(id);
			else chat.open(id);
		},
		open(id: string) {
			setOpened(stateOf(id).stage);
			open(id);
		},
		apply(id: string) {
			const state = stateOf(id);
			const { stage } = state;
			const job = jobs.get(id);
			if ((canApply(stage) || canStartAgain(state)) && job) {
				// The press is the person's yes. The message is only for Mochi.
				void begin([id]);
				select(null);
				onApply(job);
			} else if (stage === "resume") {
				chat.open(id);
			} else if (needsPerson(stage)) {
				goTo(stage === "details" && asker ? asker : id);
			} else {
				select(id);
			}
		},
	};

	/** What to say for a job they pressed Apply on that has no application. */
	function notStarted(job: JobMatch) {
		const { rows, listError, refresh } = applications;
		if (rows === null) {
			return listError && <LoadError message={listError} onRetry={refresh} />;
		}
		return (
			<>
				<ChatText from="mochi">
					{applications.setAside.includes(job.id) ||
					stateOf(job.id).stage === "skipped"
						? `Okay, I’ve skipped ${nameOf(job)} for now. Want to pick it back up?`
						: `I haven’t applied to ${nameOf(job)} yet. Want to pick it back up?`}
				</ChatText>
				<Button
					variant="secondary"
					size="compact"
					className="self-start"
					onClick={() => begin([job.id])}
				>
					Continue applying
				</Button>
			</>
		);
	}

	/** The applications that belong to one place in the chat. */
	function stepsAt(jobIds: string[]) {
		const shown = jobIds.flatMap((id) => {
			const job = jobs.get(id);
			const state = stateOf(id);
			return job && state.stage !== "none" ? [{ job, state }] : [];
		});
		const visible = shown.filter(
			({ job, state: { stage } }) =>
				hasSteps(stage) &&
				// Only the new question waits. What came before it stays.
				(stage === "form" || !isHeld(job.id, stage)) &&
				(stage !== "details" || job.id === asker),
		);
		const working = shown.filter(({ state }) => isWorking(state.stage));
		// Until it has started there is nothing in the list to check.
		const starting = working.some(({ state }) => state.stage === "starting");
		const waiting: Waiting | null = working.length
			? {
					key: `${working.map(({ job, state }) => keyOf(job.id, state.stage)).join(" ")}:${applications.answers}`,
					onCheck: starting ? undefined : applications.refresh,
				}
			: null;
		const stoppable = working.flatMap(({ state: { stage, application } }) =>
			(stage === "tailoring" || stage === "filling") && application
				? [application.id]
				: [],
		);
		return {
			waiting,
			stop: stoppable.map((id) => (
				<StopApplying key={id} applicationId={id} applications={applications} />
			)),
			thinking:
				working.length > 0 ||
				shown.some(({ job, state: { stage } }) => isHeld(job.id, stage)),
			steps:
				visible.length > 0
					? visible.map(({ job, state }) => (
							<div
								key={job.id}
								id={placeOf(job.id)}
								className="flex flex-col gap-3"
							>
								<ApplicationSteps
									job={job}
									state={
										isHeld(job.id, state.stage)
											? { ...state, stage: "filling" }
											: state
									}
									asks={job.id === asker}
									applications={chat}
								/>
							</div>
						))
					: null,
		};
	}

	const idsAt = (places: [string, number][], index: number) =>
		places.filter(([, place]) => place === index).map(([id]) => id);

	return {
		applications: chat,
		/** What follows from the message at this place. Null if it isn't a press. */
		stepsAfterPress(index: number) {
			const ids = idsAt([...pressed], index);
			if (!ids.length) return null;
			const [state] = ids.map(stateOf);
			const job = jobs.get(ids[0]);
			return {
				...stepsAt(ids),
				/** Mochi's "I'm on it" would be wrong, or may turn out to be. */
				unsure:
					state.stage === "problem" ||
					(state.stage === "starting" &&
						(!state.application || state.application.stage === "skipped")),
				notStarted:
					(state.stage === "none" || state.stage === "skipped") && job
						? notStarted(job)
						: null,
			};
		},
		/** Rows for applications that were started somewhere else. */
		rowsAt(count: number) {
			const ids = idsAt(Object.entries(placed), count).filter(
				(id) => !pressed.has(id),
			);
			return ids.map((id) => {
				const { steps, thinking, waiting, stop } = stepsAt([id]);
				const { stage } = stateOf(id);
				const job = jobs.get(id);
				if (job && stage === "none" && applications.setAside.includes(id)) {
					return (
						<MessageScrollerItem key={id}>
							<ChatRow from="mochi">{notStarted(job)}</ChatRow>
						</MessageScrollerItem>
					);
				}
				// No message above says which job this is about.
				const failed =
					stage === "failed" || stage === "problem" ? job : undefined;
				return steps || thinking ? (
					<MessageScrollerItem key={id}>
						<ChatRow
							from="mochi"
							thinking={thinking}
							waiting={waiting}
							aside={stop}
						>
							{failed && (
								<ChatText from="mochi">
									About {jobName(failed, jobs.values())}:
								</ChatText>
							)}
							{steps}
						</ChatRow>
					</MessageScrollerItem>
				) : null;
			});
		},
		/** Ones that wait further up, where they are easy to miss. */
		reminders: waiting
			.filter(
				({ job, state: { stage } }) =>
					!isHeld(job.id, stage) &&
					(stage !== "details" || job.id === asker) &&
					turnOf(job.id) < lastTurn,
			)
			.map(({ job }) => (
				<Button
					key={job.id}
					variant="secondary"
					size="compact"
					className="self-center"
					onClick={() => goTo(job.id)}
				>
					{job.title} needs you
				</Button>
			)),
		panelJob:
			(!reviewed && selectedMatchId && jobs.get(selectedMatchId)) || null,
	};
}

/** Jobs Mochi found or put up to apply to, each with its Apply button. */
export function ApplyCards({
	jobs,
	applications,
}: {
	jobs: JobMatch[];
	applications: Applications;
}) {
	const { size } = useSizeContext();
	const { selectedMatchId, select, apply, view, stateOf } = applications;
	const [showAll, setShowAll] = useState(false);
	return (
		<div className="flex flex-col gap-2">
			<CardGroup orientation="inline">
				{(showAll ? jobs : jobs.slice(0, SHOWN_JOBS)).map((job) => (
					<Card
						key={job.id}
						selected={selectedMatchId === job.id}
						onClick={() => select(selectedMatchId === job.id ? null : job.id)}
						label={nameOf(job)}
						className="px-2.5"
					>
						<MatchLogo job={job} />
						<CardHeader>
							<CardTitle className="min-w-0 max-w-full whitespace-nowrap">
								{job.title}
							</CardTitle>
							<CardDescription
								className={cn(typeClass("body", size), "truncate")}
							>
								{jobSubtitle(job)}
							</CardDescription>
						</CardHeader>
						<CardFooter>
							{/* Not before it is known which ones they applied to. */}
							{applications.rows && (
								<ApplicationAction
									short
									state={stateOf(job.id)}
									onPress={() => apply(job.id)}
									onView={
										view && stateOf(job.id).problem?.picture
											? () => view(job.id)
											: undefined
									}
								/>
							)}
						</CardFooter>
					</Card>
				))}
			</CardGroup>
			{!showAll && jobs.length > SHOWN_JOBS && (
				<Button
					variant="ghost"
					size="compact"
					className={cn(OWN_HOVER, "self-center")}
					onClick={() => setShowAll(true)}
				>
					Show more
				</Button>
			)}
		</div>
	);
}
