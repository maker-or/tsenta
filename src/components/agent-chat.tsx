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
import { ChatScroller } from "@/components/chat-scroller";
import type { JobMatch } from "@/components/dashboard-data";
import {
	JobDetailPanel,
	jobSubtitle,
	MatchLogo,
} from "@/components/job-detail-panel";
import { LoadError } from "@/components/load-error";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { ChatMessage } from "@/components/ui/chat-message";
import {
	InputMessage,
	type QueuedMessage,
} from "@/components/ui/input-message";
import {
	MessageScrollerContent,
	MessageScrollerItem,
} from "@/components/ui/message-scroller";
import { Skeleton } from "@/components/ui/skeleton";
import { ThinkingIndicator } from "@/components/ui/thinking-indicator";
import {
	ThinkingStep,
	ThinkingSteps,
	ThinkingStepsContent,
	ThinkingStepsHeader,
} from "@/components/ui/thinking-steps";
import { fontWeights } from "@/lib/font-weight";
import type { IconName } from "@/lib/icon-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";
import type { api } from "../../convex/_generated/api";

type FoundJobs = FunctionReturnType<typeof api.agent.findJobs>;

const COLUMN = "mx-auto w-full max-w-[640px]";
const SHOWN_JOBS = 5;

const TOOL_STEPS: Record<
	string,
	{ icon: IconName; done: string; failed: string }
> = {
	find_jobs: {
		icon: "search",
		done: "Searched jobs",
		failed: "Couldn't load jobs",
	},
	get_job: {
		icon: "file",
		done: "Read the posting",
		failed: "Couldn't read the posting",
	},
	get_profile: {
		icon: "user",
		done: "Checked your profile",
		failed: "Couldn't load your profile",
	},
	list_applications: {
		icon: "square-library",
		done: "Checked your applications",
		failed: "Couldn't load your applications",
	},
};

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

/** What the last search in a reply found: a wider retry replaces the first. */
function jobsOf(message: EveMessage): JobMatch[] {
	return (
		toolsOf(message)
			.map(foundJobs)
			.filter((jobs) => jobs.length > 0)
			.at(-1) ?? []
	);
}

function ToolStep({ tool, isLast }: { tool: EveToolPart; isLast: boolean }) {
	const step = TOOL_STEPS[tool.name];
	const failed =
		tool.state === "failed" ||
		tool.state === "rejected" ||
		tool.state === "cancelled";
	const done = tool.state === "completed";
	const count = foundJobs(tool).length;
	return (
		<ThinkingStep
			icon={step?.icon}
			label={
				failed
					? tool.state === "cancelled"
						? `${tool.label} (stopped)`
						: (step?.failed ?? `${tool.label} failed`)
					: done
						? (step?.done ?? tool.label)
						: tool.label
			}
			meta={count > 0 ? `${count} found` : undefined}
			status={
				done || tool.state === "cancelled"
					? "complete"
					: failed
						? "error"
						: "active"
			}
			isLast={isLast}
		/>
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
}: {
	message: EveMessage;
	selectedId: string | null;
	onSelect: (id: string | null) => void;
}) {
	const tools = toolsOf(message);
	const jobs = jobsOf(message);
	const text = textOf(message);
	// Until the whole reply is done: steps that fold away under streaming text
	// shrink the page, and the scroller then stops following the text.
	const running = message.metadata?.status === "streaming";
	return (
		<div className="flex flex-col gap-3">
			{tools.length > 0 && (
				<ThinkingSteps running={running}>
					<ThinkingStepsHeader
						meta={`${tools.length} ${tools.length === 1 ? "step" : "steps"}`}
					>
						{running ? "Working" : "Worked"}
					</ThinkingStepsHeader>
					<ThinkingStepsContent>
						{tools.map((tool, index) => (
							<ToolStep
								key={tool.callId}
								tool={tool}
								isLast={index === tools.length - 1}
							/>
						))}
					</ThinkingStepsContent>
				</ThinkingSteps>
			)}
			{jobs.length > 0 && (
				<JobCards jobs={jobs} selectedId={selectedId} onSelect={onSelect} />
			)}
			{text && (
				<ChatMessage
					from="assistant"
					className="w-full max-w-full [&>*]:w-full"
				>
					<AgentMarkdown streaming={running}>{text}</AgentMarkdown>
				</ChatMessage>
			)}
		</div>
	);
}

// Placeholder: the real empty state is still to be designed.
function EmptyState() {
	const { size } = useSizeContext();
	return (
		<div
			className={cn(
				COLUMN,
				"flex flex-1 flex-col items-center justify-center gap-1 text-center",
			)}
		>
			<h1
				className={cn(typeClass("title", size), "text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				What are you looking for?
			</h1>
			<p className={cn(typeClass("body", size), "text-muted-foreground")}>
				Ask about jobs, your profile or your applications.
			</p>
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
	// Keeps the empty state from flashing before the home prompt is sent.
	const [opening, setOpening] = useState(hasPendingPrompt);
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
			setOpening(false);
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

	const resuming = status === "resuming";
	const busy = status === "busy";
	// The only thing the agent asks for today is to go past its spend limit.
	const overLimit = openInteractions(agent.view).length > 0;
	const unavailable = error !== undefined && isUnavailable(error);
	const closed = overLimit || unavailable;
	const last = messages.at(-1);
	const waiting =
		busy &&
		!overLimit &&
		(last?.role !== "assistant" ||
			(!textOf(last) && toolsOf(last).length === 0));
	const empty =
		!opening && !resuming && !busy && !error && messages.length === 0;

	function handleSend(text: string) {
		setDraft("");
		send(text).catch(() => {});
	}

	return (
		<div className="flex h-dvh">
			<div className="flex min-w-0 flex-1 flex-col pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)]">
				{header}
				{resuming ? (
					<div aria-busy="true" className="flex-1 px-6 pt-8">
						<div className={cn(COLUMN, "flex flex-col gap-3")}>
							<span className="sr-only">Loading chat</span>
							<Skeleton className="h-9 w-1/2 self-end rounded-full" />
							<Skeleton className="mt-4 h-4 w-11/12" />
							<Skeleton className="h-4 w-3/4" />
						</div>
					</div>
				) : empty ? (
					<EmptyState />
				) : (
					<ChatScroller
						className="flex-1"
						viewportClassName="scroll-fade px-6 pt-8 pb-8"
					>
						<MessageScrollerContent
							aria-busy={busy}
							className={cn(COLUMN, "gap-6")}
						>
							<AnimatePresence initial={false}>
								{messages.map((message) => {
									const text = textOf(message);
									if (message.role === "user") {
										return (
											<MessageScrollerItem key={message.id} anchor>
												{/* The stock bubble fill is lost on this page's surface. */}
												<ChatMessage
													from="user"
													className="[&>.text-pretty]:bg-accent"
												>
													{text}
												</ChatMessage>
											</MessageScrollerItem>
										);
									}
									if (!text && toolsOf(message).length === 0) return null;
									return (
										<MessageScrollerItem key={message.id}>
											<Reply
												message={message}
												selectedId={selectedMatchId}
												onSelect={select}
											/>
										</MessageScrollerItem>
									);
								})}
							</AnimatePresence>
							{waiting && (
								<MessageScrollerItem>
									<ThinkingIndicator />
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
											const text = sent.at(-1);
											if (text) handleSend(text);
											else onNewChat();
										}}
									/>
								)
							)}
						</MessageScrollerContent>
					</ChatScroller>
				)}

				<div className="px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
					<InputMessage
						className={COLUMN}
						value={draft}
						onValueChange={setDraft}
						onSend={handleSend}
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
						placeholder="Message Tsenta"
						textareaProps={{ "aria-label": "Message Tsenta" }}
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
