import { usePostHog } from "@posthog/react";
import type { FunctionReturnType } from "convex/server";
import {
	ClientError,
	type EveMessage,
	type EveToolPart,
	SessionFailedError,
} from "eve/client";
import { openInteractions, turns } from "eve/events";
import { useEveAgent } from "eve/react";
import { AnimatePresence } from "motion/react";
import {
	Fragment,
	type ReactNode,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { AddResume } from "@/components/add-on-tsenta";
import { AgentMarkdown } from "@/components/agent-markdown";
import {
	hasPendingPrompt,
	pendingAgent,
	takePendingPrompt,
} from "@/components/agent-prompt";
import {
	ApplyCards,
	useChatApplications,
} from "@/components/chat-applications";
import { ChatRow, ChatText } from "@/components/chat-row";
import { ChatScroller } from "@/components/chat-scroller";
import { type Contact, ContactCards } from "@/components/contact-cards";
import type { JobMatch } from "@/components/dashboard-data";
import { useFirstName } from "@/components/first-name";
import { FormSummary } from "@/components/inline-form";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { withoutMailMarks } from "@/components/mail-card";
import { MessageActions } from "@/components/message-actions";
import { ChangesCostume, MochiHandoff } from "@/components/mochi-handoff";
import { MochiAgentContext, MochiPicture } from "@/components/mochi-picture";
import { MochiScene } from "@/components/mochi-scene";
import { MochiThinking } from "@/components/mochi-thinking";
import { ModelHandoff } from "@/components/model-handoff";
import { OutreachCard, type OutreachNote } from "@/components/outreach-note";
import {
	QuestionSteps,
	StartsUnsentContext,
	UnsentAnswers,
} from "@/components/question-steps";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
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
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { pressedJobId, pressMessage, similarJobs } from "@/lib/apply-press";
import { askedFromBrief } from "@/lib/brief-ask";
import { type ChatModel, modelsIn } from "@/lib/chat-models";
import { pickedContactId, pickMessage } from "@/lib/contact-pick";
import { type FormField, readAnswers, SKIP_FORM } from "@/lib/inline-form";
import { isMochiAgent, type MochiAgent } from "@/lib/mochi-agents";
import {
	isGreetingId,
	MOCHI_GREETINGS,
	pickGreeting,
} from "@/lib/mochi-greetings";
import { TSENTA_SILENT } from "@/lib/unreachable";
import { cn } from "@/lib/utils";
import { NO_REPLY, whyNoReply } from "@/lib/why-no-reply";
import type { api } from "../../convex/_generated/api";

type FoundJobs = FunctionReturnType<typeof api.agent.findJobs>;

const COLUMN = "mx-auto w-full max-w-[720px]";

/**
 * Until a message has arrived, eve shows its parts as one text with a line each. This
 * puts them back, so what a button sends along stays hidden from the start.
 */
function withParts(message: EveMessage): EveMessage {
	const [only] = message.parts;
	if (
		!message.metadata?.optimistic ||
		message.parts.length !== 1 ||
		only.type !== "text"
	) {
		return message;
	}
	const at = only.text.lastIndexOf("\n");
	if (at < 0) return message;
	const parts = [
		{ ...only, text: only.text.slice(0, at) },
		{ ...only, text: only.text.slice(at + 1) },
	];
	return pressedJobId(parts) || pickedContactId(parts) || askedFromBrief(parts)
		? { ...message, parts }
		: message;
}

function textOf(message: EveMessage) {
	// The id that comes with a button isn't something the person said.
	const parts =
		pressedJobId(message.parts) ||
		pickedContactId(message.parts) ||
		askedFromBrief(message.parts)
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

/** Who took over with this step, if it was a switch. */
function switchedTo(part: EveMessage["parts"][number]) {
	if (
		part.type !== "tool" ||
		part.name !== "switch_mochi" ||
		part.state !== "completed"
	) {
		return null;
	}
	const now = (part.output as { now?: unknown } | null | undefined)?.now;
	return isMochiAgent(now) ? now : null;
}

/** What one Mochi says in a reply, with one model. */
type Piece = { mochi: MochiAgent; model: ChatModel; message: EveMessage };

/**
 * A reply, cut where another Mochi or another model took over. `mochi` and `model` are
 * who begin it, and `steps` which model wrote each step.
 */
function piecesOf(
	message: EveMessage,
	mochi: MochiAgent,
	model: ChatModel,
	steps: Map<number, ChatModel>,
): Piece[] {
	const pieces: Piece[] = [];
	let from = 0;
	message.parts.forEach((part, index) => {
		const step = "stepIndex" in part ? part.stepIndex : undefined;
		const writer = (step !== undefined && steps.get(step)) || model;
		if (writer !== model) {
			// Nothing said yet: the whole reply is the other model's.
			if (index > from) {
				const parts = message.parts.slice(from, index);
				pieces.push({ mochi, model, message: { ...message, parts } });
			}
			model = writer;
			from = index;
		}
		const next = switchedTo(part);
		if (!next || next === mochi) return;
		const parts = message.parts.slice(from, index);
		pieces.push({ mochi, model, message: { ...message, parts } });
		mochi = next;
		from = index + 1;
	});
	const parts = from ? message.parts.slice(from) : message.parts;
	pieces.push({
		mochi,
		model,
		message: from ? { ...message, parts } : message,
	});
	return pieces;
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

/** The note Mochi has written to someone. */
function savedNote(tool: EveToolPart): OutreachNote | null {
	if (tool.name !== "save_note" || tool.state !== "completed") return null;
	const output = tool.output as Partial<OutreachNote> | null | undefined;
	return output?.contactId && output.message ? (output as OutreachNote) : null;
}

type Contacts = FunctionReturnType<typeof api.agent.findContacts>["contacts"];

/** How many people to choose from. The best ones come first. */
const SHOWN_CONTACTS = 3;

/** The people Mochi found, to choose who to write to. */
function foundContacts(tool: EveToolPart): Contact[] {
	if (tool.name !== "find_contacts" || tool.state !== "completed") return [];
	const output = tool.output as { contacts?: Contacts } | null | undefined;
	return (output?.contacts ?? []).slice(0, SHOWN_CONTACTS);
}

/** Everyone Mochi found, to say on a note who it is for. */
function contactsIn(messages: readonly EveMessage[]) {
	return new Map(
		messages.flatMap((message) =>
			toolsOf(message).flatMap((tool) => {
				if (tool.name !== "find_contacts" || tool.state !== "completed") {
					return [];
				}
				const output = tool.output as { contacts?: Contacts } | undefined;
				return (output?.contacts ?? []).map(
					(contact) => [contact.contactId, contact] as const,
				);
			}),
		),
	);
}

type Section =
	| { type: "text"; key: string; text: string }
	| { type: "apply"; key: string; jobs: JobMatch[] }
	| { type: "note"; key: string; note: OutreachNote }
	| { type: "people"; key: string; contacts: Contact[] }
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
	const notes = new Map<string, OutreachNote>();
	let people: Contact[] = [];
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
			const found = foundContacts(part);
			if (found.length) people = found;
			// Written again, only the last one counts.
			const note = savedNote(part);
			if (note) notes.set(`${note.contactId}-${note.channel}`, note);
		}
	}
	// Once there is a note, the choice was made.
	if (people.length > 0 && notes.size === 0) {
		sections.push({ type: "people", key: "people", contacts: people });
	}
	for (const [key, note] of notes) {
		sections.push({ type: "note", key: `note-${key}`, note });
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

/** What the searches in a reply found. The same words again are a wider retry. */
function jobsOf(message: EveMessage): JobMatch[] {
	const searches = new Map<string, JobMatch[]>();
	for (const tool of toolsOf(message)) {
		const jobs = foundJobs(tool);
		if (!jobs.length) continue;
		const { search = "" } = (tool.input ?? {}) as { search?: string };
		searches.set(search.trim().toLowerCase(), jobs);
	}
	const all = [...searches.values()].flat();
	return [...new Map(all.map((job) => [job.id, job])).values()];
}

/** Whether the last search couldn't be done, since they have no resume. */
const lacksResume = (message: EveMessage) =>
	(
		toolsOf(message)
			.filter(
				({ name, state }) => name === "find_jobs" && state === "completed",
			)
			.at(-1)?.output as Partial<FoundJobs> | undefined
	)?.needsResume === true;

/** Whether a reply has something to press or fill in, and not only words. */
const hasCards = (message: EveMessage) =>
	jobsOf(message).length > 0 ||
	sectionsOf(message).some((section) => section.type !== "text");

/**
 * Whether Tsenta didn't answer what this reply needed, so its words are about
 * nothing. One Mochi asked again and got is fine.
 */
function isLost(message: EveMessage) {
	const tool = toolsOf(message)
		.filter(({ state }) => state === "completed" || state === "failed")
		.at(-1);
	return (
		tool?.state === "failed" &&
		tool.error?.message.includes(TSENTA_SILENT) === true &&
		!hasCards(message)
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
	const startsUnsent = useContext(StartsUnsentContext);
	const [unsent, setUnsent] = useState<Omit<Answer, "interactionId"> | null>(
		startsUnsent ? {} : null,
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
		) : (
			// The answer itself is their next message.
			<p className="text-muted-foreground">You answered in your own words</p>
		);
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
			keepAs={interactionId}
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
	contacts,
	applications,
	goesOn = false,
	onAskAgain,
	onAnswer,
	onPick,
}: {
	message: EveMessage;
	/** What it shows. */
	jobs: JobMatch[];
	sections: Section[];
	contacts: ReturnType<typeof contactsIn>;
	applications: Applications;
	/** An application follows in the same reply, so it doesn't end here. */
	goesOn?: boolean;
	onAskAgain?: () => void;
	onAnswer: (answer: Answer) => Promise<unknown>;
	/** Left out when this chat can't go on. */
	onPick?: (contact: Contact) => void;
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
				) : section.type === "people" ? (
					<ContactCards
						key={section.key}
						contacts={section.contacts}
						onPick={onPick}
					/>
				) : section.type === "note" ? (
					<OutreachCard
						key={section.key}
						note={{ ...contacts.get(section.note.contactId), ...section.note }}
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
									text={withoutMailMarks(textOf(message))}
									onAskAgain={onAskAgain}
								/>
							)
						}
					>
						<AgentMarkdown streaming={running}>{section.text}</AgentMarkdown>
					</ChatText>
				),
			)}
			{lacksResume(message) && onAskAgain && <AddResume onAdded={onAskAgain} />}
		</div>
	);
}

/** In place of a reply: why there is none, and what to do. */
function Ending({
	text,
	action,
	onAction,
}: {
	text: string;
	action: string;
	onAction: () => void;
}) {
	return (
		<div role="alert" className="flex flex-col items-start gap-3">
			<ChatText from="mochi">{text}</ChatText>
			<Button variant="secondary" size="compact" onClick={onAction}>
				{action}
			</Button>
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

/** What the chat needs from eve. */
export type ChatAgent = Pick<
	ReturnType<typeof useEveAgent>,
	"messages" | "status" | "error" | "view" | "send" | "respond" | "cancel"
>;

export function AgentChat({
	chatId,
	agentName,
	onChatCreated,
	onNewChat,
	onSent,
	header,
	useAgent = useEveAgent,
}: {
	/** The chat to reopen. Leave it out to start a new one. */
	chatId?: string;
	/** Who that chat is with. A new one goes by the prompt that opens it. */
	agentName?: MochiAgent;
	onChatCreated: (chatId: string, agent: MochiAgent) => void;
	onNewChat: () => void;
	/** Hears of each message they send: the first one, and how many there are. */
	onSent?: (
		chatId: string,
		first: string,
		count: number,
		agent: MochiAgent,
	) => void;
	/** Shown above the conversation, beside the open job. */
	header: ReactNode;
	/** Who answers. Only the components page passes its own, and never changes it. */
	useAgent?: (options: Parameters<typeof useEveAgent>[0]) => ChatAgent;
}) {
	const { token } = useSession();
	const posthog = usePostHog();
	const keyboard = useKeyboardHeight();
	const [draft, setDraft] = useState("");
	const [queue, setQueue] = useState<QueuedMessage[]>([]);
	const name = useFirstName();
	// Mochi speaks first in a new chat, unless the person already has, on the
	// home screen.
	const [firstGreeting] = useState(() =>
		chatId || hasPendingPrompt() ? undefined : pickGreeting(),
	);

	// Who the chat was opened with. Its address goes by this one, whoever talks now.
	const [mochi] = useState(() => agentName ?? pendingAgent());

	const [reopened] = useState(chatId !== undefined);
	// Someone who has left the page must not be pulled back to a new chat.
	const mounted = useRef(false);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);

	const agent = useAgent({
		agent: mochi,
		auth: { bearer: async () => token },
		initialSession: chatId ? { sessionId: chatId, streamIndex: 0 } : undefined,
		resume: chatId !== undefined,
		// So Mochi knows what day and time it is for them.
		prepareSend: (turn) => ({
			...turn,
			clientContext: {
				...(typeof turn.clientContext === "object" && turn.clientContext),
				zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
			},
		}),
		fetch: reopened ? (fetchExisting as typeof fetch) : undefined,
		onSessionChange: (session) => {
			const id = session?.sessionId;
			if (mounted.current && id && id !== chatId) onChatCreated(id, mochi);
		},
	});
	const { status, error, send, respond } = agent;
	const messages = useMemo(
		() => agent.messages.map(withParts),
		[agent.messages],
	);

	useEffect(() => {
		// The timer lets React's development double mount cancel the first run.
		const timer = window.setTimeout(() => {
			const prompt = takePendingPrompt();
			// A failed send shows through `error`.
			if (prompt) send(prompt).catch(() => {});
		});
		return () => window.clearTimeout(timer);
	}, [send]);

	const pieces = useMemo(() => {
		let now = mochi;
		let model: ChatModel = "claude";
		return messages.map((message) => {
			const said = piecesOf(
				message,
				now,
				model,
				message.role === "assistant"
					? modelsIn(agent.view, message.metadata?.turnId).steps
					: new Map(),
			);
			now = said[said.length - 1].mochi;
			model = said[said.length - 1].model;
			return said;
		});
	}, [messages, mochi, agent.view]);
	/** Who is talking after this many messages. */
	const mochiAfter = (count: number) =>
		pieces[count - 1]?.at(-1)?.mochi ?? mochi;
	const mochiNow = mochiAfter(messages.length);

	const jobsById = useMemo(
		() =>
			new Map(
				[
					...messages.flatMap((message) => [
						...jobsOf(message),
						...toolsOf(message).flatMap((tool) => offeredJob(tool) ?? []),
					]),
				].map((job) => [job.id, job] as const),
			),
		[messages],
	);
	const contacts = useMemo(() => contactsIn(messages), [messages]);
	const sent = useMemo(
		() =>
			messages
				.filter((message) => message.role === "user")
				.map(textOf)
				.filter(Boolean),
		[messages],
	);

	const lastSent = sent.at(-1);
	const [firstWords] = sent;
	useEffect(() => {
		if (chatId && firstWords) onSent?.(chatId, firstWords, sent.length, mochi);
	}, [chatId, firstWords, sent.length, onSent, mochi]);

	const resuming = status === "resuming";
	const busy = status === "busy";
	const overLimit = openInteractions(agent.view, { kind: "budget" }).length > 0;
	// Mochi has asked something and is waiting, not working.
	const asking = openInteractions(agent.view, { kind: "question" }).some(
		(question) => question.answer === undefined,
	);
	// A new chat that never opened isn't over: that is a failure to try again.
	const unavailable =
		chatId !== undefined && error !== undefined && isUnavailable(error);
	const closed = overLimit || unavailable;
	const last = messages.at(-1);
	const working = busy && !overLimit && !asking;

	const replying =
		last?.role === "assistant" &&
		(sectionsOf(last).length > 0 || jobsOf(last).length > 0 || isLost(last));
	/** The model that takes over with this piece of a reply, if one does. */
	const takesOver = (index: number, at = 0) => {
		const before =
			pieces[index]?.[at - 1] ?? pieces.slice(0, index).at(-1)?.at(-1);
		const model = pieces[index]?.[at]?.model;
		return model && model !== (before?.model ?? "claude") ? model : null;
	};
	/** The Mochi who hands over to this piece of a reply, if one does. */
	const handedBy = (index: number, at: number) => {
		const before = pieces[index]?.[at - 1]?.mochi;
		return before && before !== pieces[index][at].mochi ? before : null;
	};
	// Known before it has said a word.
	const answering = working
		? modelsIn(agent.view, turns(agent.view).at(-1)?.turnId).latest
		: undefined;
	const takingOver =
		answering && answering !== (pieces.at(-1)?.at(-1)?.model ?? "claude")
			? answering
			: working && last?.role === "assistant" && !replying
				? takesOver(messages.length - 1, (pieces.at(-1)?.length ?? 1) - 1)
				: null;
	/** Another Mochi took over before anything was said. Its row is there already. */
	const handingOver =
		working && last?.role === "assistant" && !replying
			? handedBy(messages.length - 1, (pieces.at(-1)?.length ?? 1) - 1)
			: null;
	// The chat's own record of the greeting, there from the first reply on.
	const recorded = messages.find((message) => message.metadata?.imported);
	const recordedId = recorded?.metadata?.historyId;
	const greeting = isGreetingId(recordedId) ? recordedId : firstGreeting;

	// How the last reply ended, when that wasn't with an answer.
	const lastTurn = turns(agent.view).at(-1);
	const stopped = !error && lastTurn?.outcome === "cancelled";
	const failed = error !== undefined || lastTurn?.outcome === "failed";
	const unanswered =
		last !== undefined && !last.metadata?.imported && !replying;
	const why = whyNoReply(error, lastTurn?.error);

	// Trying again sends the same words again. They are shown once.
	const repeated = useMemo(() => {
		const ids = new Set<string>();
		const cancelled = new Set(
			turns(agent.view)
				.filter(({ outcome }) => outcome === "cancelled")
				.map(({ turnId }) => turnId),
		);
		let before: EveMessage | undefined;
		/** What Mochi had said to it when they pressed stop. */
		let half: EveMessage | undefined;
		for (const message of messages) {
			if (message.metadata?.imported) continue;
			if (message.role === "user") {
				if (
					before &&
					!pressedJobId(message.parts) &&
					textOf(before) === textOf(message)
				) {
					ids.add(before.id);
					if (half) ids.add(half.id);
				}
				half = undefined;
				before = pressedJobId(message.parts) ? undefined : message;
			} else if (
				message.metadata?.turnId &&
				cancelled.has(message.metadata.turnId) &&
				!hasCards(message)
			) {
				half = message;
			} else if (sectionsOf(message).length > 0 || jobsOf(message).length > 0) {
				before = undefined;
			}
		}
		return ids;
	}, [messages, agent.view]);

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
		// From another button: with what it was about, not only the words.
		else if (
			message &&
			(askedFromBrief(message.parts) || pickedContactId(message.parts))
		) {
			const parts = message.parts.flatMap((part) =>
				part.type === "text"
					? [{ type: "text" as const, text: part.text }]
					: [],
			);
			send(parts).catch(() => {});
		} else if (lastSent) sendMessage(lastSent);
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
	const { applications, stepsAfterPress, rowsAt, panelJob } =
		useChatApplications({
			applications: useApplications(),
			jobs: jobsById,
			pressed,
			messageCount: resuming ? undefined : messages.length,
			replying: working,
			onApply: tellPressed,
			onFindSimilar: (job) => {
				// A chat that can't go on says so itself, with a way to start another.
				if (!closed) {
					send(similarJobs(job), { turnPolicy: "queue" }).catch(() => {});
				}
			},
		});

	// What became of each application is known a moment after the messages are.
	const loading =
		resuming ||
		(reopened &&
			pressed.size > 0 &&
			applications.rows === null &&
			applications.listError === null);

	function replyTo(
		index: number,
		goesOn: boolean,
		message: EveMessage | undefined = messages[index],
	) {
		if (message?.role !== "assistant") return null;
		const asked = messages[index - 1];
		const askedId = pressedJobId(asked?.parts);
		const question = asked ? textOf(asked) : "";
		// Asked for jobs like one they can't apply to, that one is no answer.
		const jobs = jobsOf(message).filter((job) => similarJobs(job) !== question);
		// Every job found has its own Apply button, so it isn't put up a second
		// time. Nor is one whose button was just pressed, which this reply is about.
		const sections = sectionsOf(
			message,
			(job) =>
				jobs.some(({ id }) => id === job.id) ||
				(askedId === job.id && !canApply(applications.stateOf(job.id).stage)),
		);
		const onAskAgain =
			index === messages.length - 1 && !goesOn && lastSent && !busy && !closed
				? sendAgain
				: undefined;
		// After a press the app does the applying, and shows how that goes.
		if (!askedId && isLost(message)) {
			return (
				<MochiScene
					kind="lost"
					action={onAskAgain && "Try again"}
					onAction={onAskAgain}
				/>
			);
		}
		// A search that found no resume can end without a word: the steps say it.
		const asksForResume = lacksResume(message) && onAskAgain !== undefined;
		if (!sections.length && !jobs.length && !asksForResume) return null;
		return (
			<Reply
				message={message}
				jobs={jobs}
				sections={sections}
				contacts={contacts}
				applications={applications}
				goesOn={goesOn}
				onAskAgain={onAskAgain}
				onAnswer={(answer) => respond([answer])}
				onPick={
					closed
						? undefined
						: (contact) => {
								// The components page has no token.
								if (token) {
									posthog.capture("contact_picked", { agent: mochiNow });
								}
								send(pickMessage(contact), { turnPolicy: "queue" }).catch(
									() => {},
								);
							}
				}
			/>
		);
	}
	// Mochi's tools ask Tsenta. Mochi being slow to write is not Tsenta's silence.
	const running =
		last?.role === "assistant" &&
		toolsOf(last).find((tool) => tool.state === "running");
	// What it has found already stays in sight.
	const waitingForTool =
		running && last && !hasCards(last) ? { key: running.callId } : null;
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

	const picture = stopped
		? "stopped"
		: why === "busy"
			? "busy"
			: why !== "unknown"
				? null
				: failed
					? "failed"
					: "silent";
	const ending =
		(stopped || failed || unanswered) &&
		!busy &&
		!resuming &&
		!closed &&
		// An unanswered question has its own way to try again.
		!asking &&
		// The app does the applying, so it goes on without Mochi's words.
		!pressIsLast &&
		!replyIsToPress &&
		(picture && !(last && hasCards(last)) ? (
			<MochiScene
				kind={picture}
				action={stopped ? lastSent && "Ask again" : "Try again"}
				onAction={lastSent ? sendAgain : onNewChat}
			/>
		) : (
			<Ending
				text={stopped ? "You stopped this reply" : NO_REPLY[why]}
				action={stopped ? "Ask again" : "Try again"}
				onAction={lastSent ? sendAgain : onNewChat}
			/>
		));
	/** It had begun to reply, so that same Mochi says how it ended. */
	const endsInReply = (pieces.at(-1) ?? []).some(
		({ message }) => replyTo(messages.length - 1, false, message) !== null,
	);

	return (
		<MochiAgentContext value={mochiNow}>
			<div
				className="flex h-dvh"
				style={
					keyboard ? { height: `calc(100dvh - ${keyboard}px)` } : undefined
				}
			>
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
								<MochiAgentContext value={mochi}>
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
									{rowsAt(0)}
								</MochiAgentContext>
								<AnimatePresence initial={false}>
									{messages.map((message, index) => {
										const others = (
											<MochiAgentContext value={mochiAfter(index + 1)}>
												{rowsAt(index + 1)}
											</MochiAgentContext>
										);
										if (
											message.metadata?.imported ||
											repeated.has(message.id)
										) {
											return others;
										}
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
												<MochiAgentContext
													key={message.id}
													value={mochiAfter(index + 1)}
												>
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
													{reply && takesOver(index + 1) && (
														<MessageScrollerItem>
															<ModelHandoff
																to={takesOver(index + 1) as ChatModel}
															/>
														</MessageScrollerItem>
													)}
													{press &&
														(reply || steps || press.thinking || writing) && (
															<MessageScrollerItem>
																<ChatRow
																	from="mochi"
																	waiting={press.waiting}
																	aside={press.stop}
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
												</MochiAgentContext>
											);
										}
										const said = pieces[index].map((piece, at, all) => ({
											...piece,
											reply:
												stepsAfterPress(index - 1) === null &&
												replyTo(index, at < all.length - 1, piece.message),
										}));
										const begun = said.some(({ reply }) => reply);
										return (
											<Fragment key={message.id}>
												{/* A row each, so what was said keeps its costume. */}
												{said.map(({ mochi, reply }, at) => {
													const isEnd = at === said.length - 1;
													const handed = handedBy(index, at);
													// There from the moment it takes over, so its change of
													// costume isn't cut off by its first word.
													const arriving =
														isEnd &&
														handed !== null &&
														working &&
														message === last &&
														!reply;
													const thinking =
														arriving || (isEnd && begun && isThinkingAt(index));
													const end =
														isEnd && begun && message === last && ending;
													if (!reply && !thinking && !end) return null;
													const newModel = takesOver(index, at);
													return (
														<ChangesCostume
															// They only ever get added to.
															// biome-ignore lint/suspicious/noArrayIndexKey: see above
															key={`${message.id}-${at}`}
															from={handed}
															to={mochi}
															live={working && !reply}
														>
															{handed && (
																<MessageScrollerItem>
																	<MochiHandoff to={mochi} pending={!reply} />
																</MessageScrollerItem>
															)}
															{newModel && (
																<MessageScrollerItem>
																	<ModelHandoff
																		to={newModel}
																		pending={!reply}
																	/>
																</MessageScrollerItem>
															)}
															<MessageScrollerItem>
																<ChatRow
																	from="mochi"
																	thinking={thinking}
																	waiting={waitingForTool}
																>
																	{reply || end ? (
																		<>
																			{reply}
																			{end}
																		</>
																	) : null}
																</ChatRow>
															</MessageScrollerItem>
														</ChangesCostume>
													);
												})}
												{others}
											</Fragment>
										);
									})}
								</AnimatePresence>
								{takingOver && (
									<MessageScrollerItem>
										<ModelHandoff to={takingOver} pending />
									</MessageScrollerItem>
								)}
								{working &&
									!replying &&
									!handingOver &&
									!pressIsLast &&
									!replyIsToPress && (
										<MessageScrollerItem>
											<ChatRow from="mochi" thinking waiting={waitingForTool} />
										</MessageScrollerItem>
									)}
								{closed ? (
									<MessageScrollerItem>
										<ChatRow from="mochi">
											{why === "ours" ? (
												<Ending
													text={NO_REPLY.ours}
													action="Start a new chat"
													onAction={onNewChat}
												/>
											) : (
												<MochiScene
													kind="over"
													text={
														overLimit
															? "This chat used up its tokens"
															: undefined
													}
													note={
														overLimit
															? "Tokens cost money. Each chat gets about $1.50 of them, so one long chat can’t burn through it all."
															: mochi === "general"
																? "A chat closes after 30 days without a message, or when it uses up its tokens."
																: "It can’t be opened anymore."
													}
													action="Start a new chat"
													onAction={onNewChat}
												/>
											)}
										</ChatRow>
									</MessageScrollerItem>
								) : (
									ending &&
									!endsInReply && (
										<MessageScrollerItem>
											<ChatRow from="mochi">{ending}</ChatRow>
										</MessageScrollerItem>
									)
								)}
							</MessageScrollerContent>
						</ChatScroller>
					)}

					<div
						className={cn(
							"px-4 md:px-6",
							keyboard
								? "pb-3"
								: "pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]",
						)}
					>
						<InputMessage
							className={COLUMN}
							value={draft}
							onValueChange={setDraft}
							onSend={(text) => {
								setDraft("");
								if (token) {
									posthog.capture("chat_message_sent", {
										agent: mochiNow,
										is_new_chat: chatId === undefined,
									});
								}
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
							textareaProps={{
								"aria-label": "Message Mochi",
								enterKeyHint: "send",
							}}
						/>
					</div>
				</div>

				<JobDetailPanel match={panelJob} applications={applications} inChat />
			</div>
		</MochiAgentContext>
	);
}
