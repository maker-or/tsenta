import type { EveMessage, EveToolPart } from "eve/client";
import { emptySessionView, foldEvents, interaction } from "eve/events";
import { useSyncExternalStore } from "react";
import type { ChatAgent } from "@/components/agent-chat";
import type { JobMatch } from "@/components/dashboard-data";
import { pressedJobId, pressMessage } from "@/lib/apply-press";
import { BACKUP_MODEL } from "@/lib/chat-models";
import type { FormField } from "@/lib/inline-form";
import { TSENTA_SILENT } from "@/lib/unreachable";
import { wait } from "@/showcase/pretend-backend";

const THINKING_MS = 1_200;
const WORD_MS = 45;

type Answer = { text?: string; optionId?: string };
/** One thing Mochi does in a reply. */
export type Step =
	| { say: string }
	/** Uses a tool. Without an output it is still at it. */
	| { use: string; output?: unknown }
	/** Tsenta didn't answer the tool. */
	| { use: string; silent: true }
	/** Shows a form. Without an answer it is still waiting for one. */
	| { ask: FormField[]; answer?: Answer };
export type Turn =
	/** `hidden` is what a button in the brief sends along, and nobody sees. */
	| { person: string; hidden?: string }
	| { press: JobMatch }
	/** `backup`: the other model answers this one. */
	| { mochi: Step[]; writing?: boolean; backup?: boolean };

type Chat = Pick<ChatAgent, "messages" | "status" | "error" | "view">;
type Parts = EveMessage["parts"];

/**
 * Stands in for eve: the conversation so far, and what Mochi says to whatever comes
 * next. No model and no network. Made once, since the chat keeps hold of it.
 */
export function pretendMochi({
	turns,
	status = "idle",
	error,
	stopped = false,
	overLimit = false,
	answersFail = false,
	replyTo,
	afterAnswer,
}: {
	turns: Turn[];
	status?: Chat["status"];
	error?: Error;
	/** The person stopped the last reply. */
	stopped?: boolean;
	/** The chat has used up its tokens. */
	overLimit?: boolean;
	/** Answers to a form don't get through. */
	answersFail?: boolean;
	replyTo: (message: { text: string; jobId: string | null }) => Step[];
	afterAnswer: Step[];
}) {
	let ids = 0;
	const newId = (kind: string) => `${kind}-${++ids}`;
	let chat: Chat = { messages: [], status, error, view: emptySessionView() };
	const listeners = new Set<() => void>();
	function set(change: Partial<Chat>) {
		chat = { ...chat, ...change };
		for (const listener of listeners) listener();
	}

	// eve only takes a view made from its own events, so questions are recorded.
	let line = 0;
	function record(type: string, data: { interactionId: string }) {
		const at = new Date().toISOString();
		const meta = { position: { line: line++, index: 0 }, at, endOfLine: true };
		const view = foldEvents(chat.view, [{ type, data, meta }]);
		const now = interaction(view, data.interactionId);
		set({
			view,
			messages: chat.messages.map((message) => ({
				...message,
				parts: message.parts.map((part) =>
					part.type === "tool" &&
					part.interaction?.interactionId === data.interactionId
						? { ...part, interaction: now }
						: part,
				),
			})),
		});
		return now;
	}
	/** A turn from start to end, for how the last reply ended. */
	function endTurn(outcome: "completed" | "cancelled") {
		const turnId = newId("turn");
		const reply = chat.messages.at(-1);
		if (reply?.role === "assistant") {
			change(reply.id, (message) => ({
				...message,
				metadata: { ...message.metadata, turnId },
			}));
		}
		const event = (type: string, data: object) => ({
			type,
			data: { turnId, ...data },
			meta: {
				position: { line: line++, index: 0 },
				at: new Date().toISOString(),
				endOfLine: true,
			},
		});
		set({
			view: foldEvents(chat.view, [
				event("turn.started", { cause: { type: "delivery" }, follows: null }),
				event("turn.settled", { outcome }),
			] as unknown as Parameters<typeof foldEvents>[1]),
		});
	}
	/** Which model writes a reply, the way eve records it. */
	function writtenBy(modelId: string, messageId: string, done: boolean) {
		const turnId = newId("turn");
		const runId = newId("run");
		const event = (type: string, data: object) => ({
			type,
			data,
			meta: {
				position: { line: line++, index: 0 },
				at: new Date().toISOString(),
				endOfLine: true,
			},
		});
		set({
			view: foldEvents(chat.view, [
				event("turn.started", {
					turnId,
					cause: { type: "delivery" },
					follows: null,
				}),
				event("model.requested", { runId, owner: { turnId } }),
				event("model.started", { runId, modelId, attempt: 0 }),
				...(done
					? [event("turn.settled", { turnId, outcome: "completed" })]
					: []),
			] as unknown as Parameters<typeof foldEvents>[1]),
		});
		change(messageId, (message) => ({
			...message,
			parts: message.parts.map(
				(part) => ({ ...part, stepIndex: 0 }) as typeof part,
			),
			metadata: { ...message.metadata, turnId },
		}));
	}
	const open = (kind: "question" | "budget") =>
		record("interaction.opened", {
			interactionId: newId(kind),
			subject: { turnId: "turn" },
			request: { kind, prompt: "" },
		} as { interactionId: string });
	const settle = (interactionId: string, answer?: Answer) =>
		record("interaction.settled", {
			interactionId,
			outcome: answer ? "accepted" : "withdrawn",
			response: answer,
		} as { interactionId: string });

	function add(role: EveMessage["role"], parts: Parts, writing = false) {
		const id = newId(role);
		const metadata = {
			status: writing ? ("streaming" as const) : ("complete" as const),
		};
		set({ messages: [...chat.messages, { id, role, parts, metadata }] });
		return id;
	}
	function change(id: string, next: (message: EveMessage) => EveMessage) {
		set({
			messages: chat.messages.map((message) =>
				message.id === id ? next(message) : message,
			),
		});
	}
	const setPart = (id: string, at: number, part: Parts[number]) =>
		change(id, (message) => ({
			...message,
			parts: [...message.parts.slice(0, at), part],
		}));
	const finish = (id: string) =>
		change(id, (message) => ({
			...message,
			metadata: { ...message.metadata, status: "complete" },
		}));
	const NO_ANSWER = {
		state: "failed",
		error: { code: "TOOL_FAILED", message: TSENTA_SILENT },
	} as const;
	const tool = (
		name: string,
		more: { output?: unknown; input?: unknown } = {},
	): EveToolPart => ({
		type: "tool",
		callId: newId("call"),
		stepIndex: 0,
		kind: "tool",
		name,
		label: name,
		state: "output" in more ? "completed" : "running",
		...more,
	});

	/** What Mochi is waiting for, and where that is. */
	let asked: { interactionId: string; messageId: string } | null = null;
	function ask(messageId: string, at: number, fields: FormField[]) {
		const question = open("question");
		if (!question) return;
		setPart(messageId, at, {
			...tool("show_form", { input: { fields } }),
			interaction: question,
		} as EveToolPart);
		asked = { interactionId: question.interactionId, messageId };
	}

	// The conversation so far.
	for (const turn of turns) {
		if ("person" in turn) {
			const words = [turn.person, ...(turn.hidden ? [turn.hidden] : [])];
			add(
				"user",
				words.map((text) => ({ type: "text", text })),
			);
		} else if ("press" in turn) add("user", pressMessage(turn.press, []));
		else {
			const id = add("assistant", [], turn.writing);
			turn.mochi.forEach((step, at) => {
				if ("say" in step) setPart(id, at, { type: "text", text: step.say });
				else if ("use" in step) {
					const call = tool(step.use);
					setPart(
						id,
						at,
						("silent" in step
							? { ...call, ...NO_ANSWER }
							: "output" in step
								? tool(step.use, { output: step.output })
								: call) as EveToolPart,
					);
				} else {
					ask(id, at, step.ask);
					if (step.answer && asked) {
						settle(asked.interactionId, step.answer);
						asked = null;
					}
				}
			});
			writtenBy(
				turn.backup ? BACKUP_MODEL : "anthropic/claude-haiku-5.5",
				id,
				!turn.writing,
			);
		}
	}
	if (stopped) endTurn("cancelled");
	if (overLimit) open("budget");

	/** Goes up when the person presses stop, which ends whatever is under way. */
	let stops = 0;
	let underWay = 0;
	async function write(id: string, steps: Step[]) {
		const mine = stops;
		const pause = async (ms: number) => {
			await wait(ms);
			return mine === stops;
		};
		const from =
			chat.messages.find((message) => message.id === id)?.parts.length ?? 0;
		for (const [index, step] of steps.entries()) {
			const at = from + index;
			if ("say" in step) {
				const words = step.say.split(/(?<=\s)/);
				for (let count = 1; count <= words.length; count++) {
					const text = words.slice(0, count).join("");
					setPart(id, at, { type: "text", text, state: "streaming" });
					if (!(await pause(WORD_MS))) return;
				}
			} else if ("use" in step) {
				const call = tool(step.use);
				setPart(id, at, call);
				if (!(await pause(THINKING_MS))) return;
				setPart(id, at, {
					...call,
					...("silent" in step
						? NO_ANSWER
						: { state: "completed", output: step.output }),
				} as EveToolPart);
				// The one who takes over thinks before it speaks.
				if (step.use === "switch_mochi" && !(await pause(THINKING_MS * 2)))
					return;
			} else {
				ask(id, at, step.ask);
				return;
			}
		}
		finish(id);
	}
	let last = Promise.resolve();
	/** One reply at a time, as in the app. */
	function take(work: () => Promise<void>) {
		const mine = stops;
		underWay++;
		set({ status: "busy", error: undefined });
		last = last.then(async () => {
			if (mine !== stops) return;
			await work();
			if (mine === stops && --underWay === 0) {
				endTurn("completed");
				set({ status: "idle" });
			}
		});
	}

	const agent = {
		async send(content: unknown) {
			const parts = (
				typeof content === "string"
					? [{ type: "text", text: content }]
					: content
			) as Extract<Parts[number], { type: "text" }>[];
			if (asked) {
				// They wrote something instead of filling in the form.
				settle(asked.interactionId, { text: parts[0].text });
				finish(asked.messageId);
				asked = null;
			}
			add("user", parts);
			take(async () => {
				const mine = stops;
				await wait(THINKING_MS);
				if (mine !== stops) return;
				const id = add("assistant", [], true);
				const jobId = pressedJobId(parts);
				await write(id, replyTo({ text: parts[0].text, jobId }));
			});
		},
		async respond([answer]: (Answer & { interactionId: string })[]) {
			await wait(THINKING_MS / 2);
			if (answersFail) throw new Error("Not sent");
			if (asked?.interactionId !== answer.interactionId) return;
			const { messageId } = asked;
			asked = null;
			const { interactionId, ...value } = answer;
			settle(interactionId, value);
			take(async () => {
				const mine = stops;
				await wait(THINKING_MS);
				if (mine !== stops) return;
				await write(messageId, afterAnswer);
			});
		},
		async cancel() {
			stops++;
			underWay = 0;
			if (asked) settle(asked.interactionId);
			asked = null;
			const writing = chat.messages.at(-1);
			if (writing?.role === "assistant") finish(writing.id);
			endTurn("cancelled");
			set({ status: "idle" });
		},
		// The chat never reads the receipts eve gives back for these.
	} as unknown as Pick<ChatAgent, "send" | "respond" | "cancel">;

	const subscribe = (listener: () => void) => {
		listeners.add(listener);
		return () => listeners.delete(listener);
	};
	return function usePretendMochi(): ChatAgent {
		return { ...useSyncExternalStore(subscribe, () => chat), ...agent };
	};
}
