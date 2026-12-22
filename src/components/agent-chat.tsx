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
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { AgentMarkdown } from "@/components/agent-markdown";
import { hasPendingPrompt, takePendingPrompt } from "@/components/agent-prompt";
import { useApplications } from "@/components/application-timeline";
import { ChatRow, ChatText, MochiPicture } from "@/components/chat-row";
import { ChatScroller } from "@/components/chat-scroller";
import type { JobMatch } from "@/components/dashboard-data";
import { useFirstName } from "@/components/first-name";
import {
	JobDetailPanel,
	jobSubtitle,
	MatchLogo,
} from "@/components/job-detail-panel";
import { LoadError } from "@/components/load-error";
import { MessageActions } from "@/components/message-actions";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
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
	isGreetingId,
	MOCHI_GREETINGS,
	pickGreeting,
} from "@/lib/mochi-greetings";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";
import type { api } from "../../convex/_generated/api";

type FoundJobs = FunctionReturnType<typeof api.agent.findJobs>;

const COLUMN = "mx-auto w-full max-w-[720px]";
const SHOWN_JOBS = 5;

function textOf(message: EveMessage) {
	return message.parts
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

function JobCards({
	jobs,
	selectedId,
	onSelect,
}: {
	jobs: JobMatch[];
	selectedId: string | null;
	onSelect: (id: string | null) => void;
}) {
	const { size } = useSizeContext();
	const [showAll, setShowAll] = useState(false);
	return (
		<div className="flex flex-col gap-2">
			<CardGroup orientation="inline">
				{(showAll ? jobs : jobs.slice(0, SHOWN_JOBS)).map((job) => (
					<Card
						key={job.id}
						selected={selectedId === job.id}
						onClick={() => onSelect(selectedId === job.id ? null : job.id)}
						label={`${job.title} at ${job.companyName}`}
						className="px-2.5"
					>
						<MatchLogo job={job} />
						<CardHeader>
							<CardTitle>{job.title}</CardTitle>
							<CardDescription className={typeClass("body", size)}>
								{jobSubtitle(job)}
							</CardDescription>
						</CardHeader>
					</Card>
				))}
			</CardGroup>
			{!showAll && jobs.length > SHOWN_JOBS && (
				<Button
					variant="ghost"
					size="compact"
					className="self-center"
					onClick={() => setShowAll(true)}
				>
					Show more
				</Button>
			)}
		</div>
	);
}

function Reply({
	message,
	selectedId,
	onSelect,
	onAskAgain,
}: {
	message: EveMessage;
	selectedId: string | null;
	onSelect: (id: string | null) => void;
	onAskAgain?: () => void;
}) {
	const jobs = jobsOf(message);
	const text = textOf(message);
	const running = message.metadata?.status === "streaming";
	return (
		<div className="flex flex-col gap-3">
			{jobs.length > 0 && (
				<JobCards jobs={jobs} selectedId={selectedId} onSelect={onSelect} />
			)}
			{text && (
				<ChatText
					from="mochi"
					actions={
						!running && <MessageActions text={text} onAskAgain={onAskAgain} />
					}
				>
					<AgentMarkdown streaming={running}>{text}</AgentMarkdown>
				</ChatText>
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
	const applications = useApplications();
	const { selectedMatchId, select } = applications;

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
	const { messages, status, error, send } = agent;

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
			new Map(messages.flatMap(jobsOf).map((job) => [job.id, job] as const)),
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
	// The only thing the agent asks for today is to go past its spend limit.
	const overLimit = openInteractions(agent.view).length > 0;
	const unavailable = error !== undefined && isUnavailable(error);
	const closed = overLimit || unavailable;
	const last = messages.at(-1);
	const working = busy && !overLimit;
	const replying =
		last?.role === "assistant" &&
		(textOf(last) !== "" || jobsOf(last).length > 0);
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

	return (
		<div className="flex h-dvh">
			<div className="flex min-w-0 flex-1 flex-col pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)]">
				{header}
				{resuming ? (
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
								{messages.map((message) => {
									if (message.metadata?.imported) return null;
									const text = textOf(message);
									if (message.role === "user") {
										return (
											<MessageScrollerItem
												key={message.id}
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
										);
									}
									if (!text && jobsOf(message).length === 0) return null;
									return (
										<MessageScrollerItem key={message.id}>
											<ChatRow
												from="mochi"
												thinking={
													working && message === last && endsInTool(message)
												}
											>
												<Reply
													message={message}
													selectedId={selectedMatchId}
													onSelect={select}
													onAskAgain={
														message === last && lastSent && !busy && !closed
															? () => sendMessage(lastSent)
															: undefined
													}
												/>
											</ChatRow>
										</MessageScrollerItem>
									);
								})}
							</AnimatePresence>
							{working && !replying && (
								<MessageScrollerItem>
									<ChatRow from="mochi" thinking />
								</MessageScrollerItem>
							)}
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
								!busy && (
									<LoadError
										message="The agent couldn't finish that."
										onRetry={() => {
											if (lastSent) sendMessage(lastSent);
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

			<JobDetailPanel
				match={(selectedMatchId && jobsById.get(selectedMatchId)) || null}
				progress={applications.progress}
				passed={applications.passed}
				review={applications.review}
				onSelect={select}
				showTimeline={applications.showTimeline}
				onApply={applications.apply}
				onBack={() => select(selectedMatchId)}
				onClose={() => select(null)}
			/>
		</div>
	);
}
