import type { FunctionReturnType } from "convex/server";
import {
	ClientError,
	type EveMessage,
	type EveToolPart,
	SessionFailedError,
} from "eve/client";
import { openInteractions } from "eve/events";
import { useEveAgent } from "eve/react";
import { AnimatePresence } from "motion/react";
import {
	Fragment,
	type ReactNode,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { AgentMarkdown } from "@/components/agent-markdown";
import { hasPendingPrompt, takePendingPrompt } from "@/components/agent-prompt";
import {
	ApplyCards,
	useChatApplications,
} from "@/components/chat-applications";
import { ChatRow, ChatText, MochiPicture } from "@/components/chat-row";
import { ChatScroller } from "@/components/chat-scroller";
import type { JobMatch } from "@/components/dashboard-data";
import { useFirstName } from "@/components/first-name";
import { FormSummary } from "@/components/inline-form";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { LoadError } from "@/components/load-error";
import { MessageActions } from "@/components/message-actions";
import { MochiThinking } from "@/components/mochi-thinking";
import { QuestionSteps, UnsentAnswers } from "@/components/question-steps";
import { useSession } from "@/components/session";
import {
	InputMessage,
	type QueuedMessage,
} from "@/components/ui/input-message";
import {
	MessageScrollerContent,
	MessageScrollerItem,
} from "@/components/ui/message-scroller";
import { Skeleton } from "@/components/ui/skeleton";
import {
	type Applications,
	canApply,
	useApplications,
} from "@/components/use-applications";
import { pressedJobId, pressMessage } from "@/lib/apply-press";
import { type FormField, readAnswers, SKIP_FORM } from "@/lib/inline-form";
import {
	isGreetingId,
	MOCHI_GREETINGS,
	pickGreeting,
} from "@/lib/mochi-greetings";
import { cn } from "@/lib/utils";
import type { api } from "../../convex/_generated/api";

type FoundJobs = FunctionReturnType<typeof api.agent.findJobs>;

const COLUMN = "mx-auto w-full max-w-[720px]";

function textOf(message: EveMessage) {
	// The id that comes with a press isn't something the person said.
	const parts = pressedJobId(message.parts)
		? message.parts.slice(0, 1)
		: message.parts;
	return parts
		.flatMap((part) => (part.type === "text" && part.text ? [part.text] : []))
		.join("\n\n");
}

function toolsOf(message: EveMessage) {
	return message.parts.filter(
		(part): part is EveToolPart => part.type === "tool" && !part.hidden,
	);
}

/** The jobs a finished search returned. */
function foundJobs(tool: EveToolPart): FoundJobs["jobs"] {
	if (tool.name !== "find_jobs" || tool.state !== "completed") return [];
	const output = tool.output as Partial<FoundJobs> | null | undefined;
	return Array.isArray(output?.jobs) ? output.jobs : [];
}

/** The questions in a form Mochi has shown. */
function formFields(tool: EveToolPart): FormField[] {
	if (tool.name !== "show_form" || !tool.interaction) return [];
	const input = tool.input as { fields?: FormField[] } | undefined;
	return Array.isArray(input?.fields) ? input.fields : [];
}

/** The job Mochi has put up to apply to. */
function offeredJob(tool: EveToolPart): JobMatch | null {
	if (tool.name !== "offer_application" || tool.state !== "completed") {
		return null;
	}
	const output = tool.output as { job?: JobMatch } | null | undefined;
	return output?.job ?? null;
}

type Section =
	| { type: "text"; key: string; text: string }
	| { type: "apply"; key: string; jobs: JobMatch[] }
	| { type: "form"; key: string; tool: EveToolPart };

/**
 * A reply's words and forms in order, then the jobs to apply to as one list.
 */
function sectionsOf(
	message: EveMessage,
	/** Jobs that are on screen already. */
	hide: (job: JobMatch) => boolean = () => false,
): Section[] {
	const sections: Section[] = [];
	const offers = new Map<string, JobMatch>();
	for (const part of message.parts) {
		if (part.type === "text" && part.text) {
			const last = sections.at(-1);
			if (last?.type === "text") last.text += `\n\n${part.text}`;
			else {
				sections.push({
					type: "text",
					key: `text-${sections.length}`,
					text: part.text,
				});
			}
		} else if (part.type === "tool" && formFields(part).length > 0) {
			sections.push({ type: "form", key: part.callId, tool: part });
		} else if (part.type === "tool") {
			const job = offeredJob(part);
			if (job) offers.set(job.id, job);
		}
	}
	for (const job of offers.values()) if (hide(job)) offers.delete(job.id);
	if (offers.size > 0) {
		sections.push({ type: "apply", key: "apply", jobs: [...offers.values()] });
	}
	return sections;
}

/** Whether the last thing in a reply is a step, so its words are yet to come. */
function endsInTool(message: EveMessage) {
	return (
		message.parts
			.filter((part) => part.type === "text" || part.type === "tool")
			.at(-1)?.type === "tool"
	);
}

/** What the last search in a reply found: a wider retry replaces the first. */
function jobsOf(message: EveMessage): JobMatch[] {
	return (
		toolsOf(message)
			.map(foundJobs)
			.filter((jobs) => jobs.length > 0)
			.at(-1) ?? []
	);
}

type Answer = { interactionId: string; optionId?: string; text?: string };

function ReplyForm({
	tool,
	onAnswer,
}: {
	tool: EveToolPart;
	onAnswer: (answer: Answer) => Promise<unknown>;
}) {
	const [sending, setSending] = useState(false);
	const [unsent, setUnsent] = useState<Omit<Answer, "interactionId"> | null>(
		null,
	);
	const { interaction } = tool;
	const fields = useMemo(() => formFields(tool), [tool]);
	if (!interaction) return null;
	const { interactionId, answer } = interaction;

	if (interaction.status === "settled") {
		const answers = readAnswers(fields, answer?.text);
		if (answers) return <FormSummary fields={fields} answers={answers} />;
		return answer?.optionId === SKIP_FORM ? (
			<p className="text-muted-foreground">Skipped</p>
		) : null;
	}

	async function respond(value: Omit<Answer, "interactionId">) {
		setSending(true);
		setUnsent(null);
		try {
			await onAnswer({ interactionId, ...value });
		} catch {
			setUnsent(value);
		}
		setSending(false);
	}

	if (sending || answer !== undefined) return <MochiThinking />;
	if (unsent) {
		return (
			<UnsentAnswers
				problem="That didn’t send. Your answers are still here."
				onRetry={() => respond(unsent)}
				onChange={() => setUnsent(null)}
			/>
		);
	}
	return (
		<QuestionSteps
			fields={fields}
			skipLabel="Skip"
			onSkip={() => respond({ optionId: SKIP_FORM })}
			onComplete={(answers) => respond({ text: JSON.stringify(answers) })}
		/>
	);
}

function Reply({
	message,
	jobs,
	sections,
	applications,
	goesOn = false,
	onAskAgain,
	onAnswer,
}: {
	message: EveMessage;
	/** What it shows. */
	jobs: JobMatch[];
	sections: Section[];
	applications: Applications;
	/** An application follows in the same reply, so it doesn't end here. */
	goesOn?: boolean;
	onAskAgain?: () => void;
	onAnswer: (answer: Answer) => Promise<unknown>;
}) {
	const running = message.metadata?.status === "streaming";
	return (
		<div className="flex flex-col gap-3">
			{jobs.length > 0 && (
				<ApplyCards jobs={jobs} applications={applications} />
			)}
			{sections.map((section, index) =>
				section.type === "apply" ? (
					<ApplyCards
						key={section.key}
						jobs={section.jobs}
						applications={applications}
					/>
				) : section.type === "form" ? (
					<ReplyForm
						key={section.key}
						tool={section.tool}
						onAnswer={onAnswer}
					/>
				) : (
					<ChatText
						key={section.key}
						from="mochi"
						actions={
							!running &&
							!goesOn &&
							index === sections.length - 1 && (
								<MessageActions
									text={textOf(message)}
									onAskAgain={onAskAgain}
								/>
							)
						}
					>
						<AgentMarkdown streaming={running}>{section.text}</AgentMarkdown>
					</ChatText>
				),
			)}
		</div>
	);
}

/** This chat is over or isn't this person's: only a new one can go on. */
function isUnavailable(error: Error) {
	return (
		SessionFailedError.is(error) ||
		(ClientError.is(error) && [403, 404, 409, 410].includes(error.status))
	);
}

/**
 * eve retries "not found" for most of a minute, since a chat it has just made
 * can take a moment to appear. One being reopened is simply gone.
 */
async function fetchExisting(...args: Parameters<typeof fetch>) {
	const response = await fetch(...args);
	return response.status === 404
		? new Response(response.body, { status: 410, headers: response.headers })
		: response;
}

export function AgentChat({
	chatId,
	onChatCreated,
	onNewChat,
	header,
}: {
	/** The chat to reopen. Leave it out to start a new one. */
	chatId?: string;
	onChatCreated: (chatId: string) => void;
	onNewChat: () => void;
	/** Shown above the conversation, beside the open job. */
	header: ReactNode;
}) {
	const { token } = useSession();
	const [draft, setDraft] = useState("");
	const [queue, setQueue] = useState<QueuedMessage[]>([]);
	const name = useFirstName();
	// Mochi speaks first in a new chat, unless the person already has, on the
	// home screen.
	const [firstGreeting] = useState(() =>
		chatId || hasPendingPrompt() ? undefined : pickGreeting(),
	);

	const [reopened] = useState(chatId !== undefined);
	// Someone who has left the page must not be pulled back to a new chat.
	const mounted = useRef(false);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);

	const agent = useEveAgent({
		auth: { bearer: async () => token },
		initialSession: chatId ? { sessionId: chatId, streamIndex: 0 } : undefined,
		resume: chatId !== undefined,
		fetch: reopened ? (fetchExisting as typeof fetch) : undefined,
		onSessionChange: (session) => {
			const id = session?.sessionId;
			if (mounted.current && id && id !== chatId) onChatCreated(id);
		},
	});
	const { messages, status, error, send, respond } = agent;

	useEffect(() => {
		// The timer lets React's development double mount cancel the first run.
		const timer = window.setTimeout(() => {
			const prompt = takePendingPrompt();
			// A failed send shows through `error`.
			if (prompt) send(prompt).catch(() => {});
		});
		return () => window.clearTimeout(timer);
	}, [send]);

	const jobsById = useMemo(
		() =>
			new Map(
				messages
					.flatMap((message) => [
						...jobsOf(message),
						...toolsOf(message).flatMap((tool) => offeredJob(tool) ?? []),
					])
					.map((job) => [job.id, job] as const),
			),
		[messages],
	);
	const sent = useMemo(
		() =>
			messages
				.filter((message) => message.role === "user")
				.map(textOf)
				.filter(Boolean),
		[messages],
	);

	const lastSent = sent.at(-1);

	const resuming = status === "resuming";
	const busy = status === "busy";
	const overLimit = openInteractions(agent.view, { kind: "budget" }).length > 0;
	// Mochi has asked something and is waiting, not working.
	const asking = openInteractions(agent.view, { kind: "question" }).some(
		(question) => question.answer === undefined,
	);
	const unavailable = error !== undefined && isUnavailable(error);
	const closed = overLimit || unavailable;
	const last = messages.at(-1);
	const working = busy && !overLimit && !asking;
	const replying =
		last?.role === "assistant" &&
		(sectionsOf(last).length > 0 || jobsOf(last).length > 0);
	// The chat's own record of the greeting, there from the first reply on.
	const recorded = messages.find((message) => message.metadata?.imported);
	const recordedId = recorded?.metadata?.historyId;
	const greeting = isGreetingId(recordedId) ? recordedId : firstGreeting;

	const firstSent = messages.find(
		(message) => message.role === "user" && !message.metadata?.imported,
	);

	function sendMessage(text: string) {
		send(
			text,
			greeting && !recorded ? { clientContext: { greeting } } : undefined,
		).catch(() => {});
	}

	/** Tells Mochi about a press. The app does the applying. */
	function tellPressed(job: JobMatch) {
		if (closed) return;
		// Waits its turn if Mochi is still replying to something else.
		send(pressMessage(job, jobsById.values()), { turnPolicy: "queue" }).catch(
			() => {},
		);
	}

	function sendAgain() {
		const message = messages.filter(({ role }) => role === "user").at(-1);
		const jobId = message && pressedJobId(message.parts);
		const job = jobId ? jobsById.get(jobId) : undefined;
		// About the same job, not whichever one the words could also mean.
		if (job) tellPressed(job);
		else if (lastSent) sendMessage(lastSent);
	}

	const pressed = useMemo(() => {
		const places = new Map<string, number>();
		messages.forEach((message, index) => {
			if (message.role !== "user" || message.metadata?.imported) return;
			const jobId = pressedJobId(message.parts);
			if (jobId && jobsById.has(jobId)) places.set(jobId, index);
		});
		return places;
	}, [messages, jobsById]);
	const { applications, stepsAfterPress, rowsAt, reminders, panelJob } =
		useChatApplications({
			applications: useApplications(),
			jobs: jobsById,
			pressed,
			lastTurn: messages.reduce(
				(found, message, index) => (message.role === "user" ? index : found),
				-1,
			),
			messageCount: resuming ? undefined : messages.length,
			replying: working,
			onApply: tellPressed,
		});

	// What became of each application is known a moment after the messages are.
	const loading =
		resuming ||
		(reopened &&
			pressed.size > 0 &&
			applications.rows === null &&
			applications.listError === null);

	function replyTo(index: number, goesOn: boolean) {
		const message = messages[index];
		if (message?.role !== "assistant") return null;
		const jobs = jobsOf(message);
		const askedId = pressedJobId(messages[index - 1]?.parts);
		// Every job found has its own Apply button, so it isn't put up a second
		// time. Nor is one whose button was just pressed, which this reply is about.
		const sections = sectionsOf(
			message,
			(job) =>
				jobs.some(({ id }) => id === job.id) ||
				(askedId === job.id && !canApply(applications.stateOf(job.id).stage)),
		);
		if (sections.length === 0 && jobs.length === 0) return null;
		return (
			<Reply
				message={message}
				jobs={jobs}
				sections={sections}
				applications={applications}
				goesOn={goesOn}
				onAskAgain={
					message === last && lastSent && !busy && !closed
						? sendAgain
						: undefined
				}
				onAnswer={(answer) => respond([answer])}
			/>
		);
	}
	const isThinkingAt = (index: number) => {
		const message = messages[index];
		return (
			working &&
			message !== undefined &&
			message === last &&
			endsInTool(message)
		);
	};
	/** The last message is a press: its row is there already, and shows the cloud. */
	const pressIsLast = stepsAfterPress(messages.length - 1) !== null;
	const replyIsToPress = stepsAfterPress(messages.length - 2) !== null;

	return (
		<div className="flex h-dvh">
			<div className="flex min-w-0 flex-1 flex-col pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)]">
				{header}
				{loading ? (
					<div aria-busy="true" className="flex-1 px-4 pt-8 md:px-6">
						<div className={cn(COLUMN, "flex gap-2.5 md:gap-3")}>
							<span className="sr-only">Loading chat</span>
							<MochiPicture />
							<div className="flex flex-1 flex-col gap-3 pt-1">
								<Skeleton className="h-4 w-11/12" />
								<Skeleton className="h-4 w-3/4" />
							</div>
						</div>
					</div>
				) : (
					<ChatScroller
						className="flex-1"
						viewportClassName="scroll-fade px-4 pt-8 pb-8 md:px-6"
					>
						<MessageScrollerContent
							aria-busy={busy}
							className={cn(COLUMN, "gap-10")}
						>
							{greeting && (
								<MessageScrollerItem>
									<ChatRow from="mochi">
										{name !== undefined && (
											<ChatText from="mochi">
												{MOCHI_GREETINGS[greeting](name ? ` ${name}` : "")}
											</ChatText>
										)}
									</ChatRow>
								</MessageScrollerItem>
							)}
							<AnimatePresence initial={false}>
								{messages.map((message, index) => {
									const others = rowsAt(index + 1);
									if (message.metadata?.imported) return others;
									if (message.role === "user") {
										const text = textOf(message);
										const press = stepsAfterPress(index);
										const writing = working && index >= messages.length - 2;
										const notStarted = !writing && press?.notStarted;
										const steps = notStarted || press?.steps;
										const reply =
											press &&
											!press.unsure &&
											!notStarted &&
											replyTo(index + 1, steps !== null || press.thinking);
										return (
											<Fragment key={message.id}>
												<MessageScrollerItem
													// Sending scrolls the message to the top. The first
													// one stays under the greeting it answers.
													anchor={!greeting || message.id !== firstSent?.id}
												>
													<ChatRow from="person">
														<ChatText
															from="person"
															actions={<MessageActions text={text} />}
														>
															{text}
														</ChatText>
													</ChatRow>
												</MessageScrollerItem>
												{/* One reply from start to end: Mochi's words, then every
												    step of the application. */}
												{press &&
													(reply || steps || press.thinking || writing) && (
														<MessageScrollerItem>
															<ChatRow
																from="mochi"
																thinking={
																	press.thinking ||
																	(!reply && !steps && writing)
																}
															>
																{reply || steps ? (
																	<>
																		{reply}
																		{steps}
																	</>
																) : null}
															</ChatRow>
														</MessageScrollerItem>
													)}
												{others}
											</Fragment>
										);
									}
									const reply =
										stepsAfterPress(index - 1) === null &&
										replyTo(index, false);
									return (
										<Fragment key={message.id}>
											{reply && (
												<MessageScrollerItem>
													<ChatRow from="mochi" thinking={isThinkingAt(index)}>
														{reply}
													</ChatRow>
												</MessageScrollerItem>
											)}
											{others}
										</Fragment>
									);
								})}
							</AnimatePresence>
							{working && !replying && !pressIsLast && !replyIsToPress && (
								<MessageScrollerItem>
									<ChatRow from="mochi" thinking />
								</MessageScrollerItem>
							)}
							{reminders}
							{closed ? (
								<LoadError
									message={
										overLimit
											? "This chat has reached its limit."
											: "This chat can't be continued."
									}
									action="Start a new chat"
									onRetry={onNewChat}
								/>
							) : (
								error &&
								!busy &&
								// An unanswered question has its own way to try again.
								!asking &&
								// The app does the applying, so it goes on without Mochi's words.
								!pressIsLast &&
								!replyIsToPress && (
									<LoadError
										message="The agent couldn't finish that."
										onRetry={() => {
											if (lastSent) sendAgain();
											else onNewChat();
										}}
									/>
								)
							)}
						</MessageScrollerContent>
					</ChatScroller>
				)}

				<div className="px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] md:px-6">
					<InputMessage
						className={COLUMN}
						value={draft}
						onValueChange={setDraft}
						onSend={(text) => {
							setDraft("");
							sendMessage(text);
						}}
						disabled={resuming || closed}
						status={busy ? "streaming" : error ? "error" : "idle"}
						onStop={() => {
							// Nothing left to stop when the reply has just ended.
							agent.cancel().catch(() => {});
						}}
						queue={queue}
						onQueueChange={setQueue}
						history={sent}
						maxRows={8}
						placeholder="Message Mochi"
						textareaProps={{ "aria-label": "Message Mochi" }}
					/>
				</div>
			</div>

			<JobDetailPanel match={panelJob} applications={applications} inChat />
		</div>
	);
}
