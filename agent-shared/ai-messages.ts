// What PostHog is sent of a chat: our instructions, what the person wrote and what Mochi
// answered. It takes only what is known to be words, so tool data, files, reasoning and
// anything new stay out. A tool shows only by its name.

type Part =
	| { type: "text"; text: string }
	| { type: "function"; function: { name: string; arguments: object } };
type Message = { role: string; content: Part[] };

const ROLES = ["system", "user", "assistant"];
/** How each file in mochis/ starts, after the line eve puts above it. */
const MOCHI = /^(Instructions \([^\n]*\n+)?You are Mochi/;
// Words in a chat that nobody in it wrote, and that can hold mail or job data: our own
// notes to Mochi (channel.ts), and eve's summary of a long chat.
const NOT_SAID = ["From the app:", "Summary of our conversation so far:"];

const isSaid = (text: string) =>
	text.trim() !== "" &&
	!NOT_SAID.some((start) => text.trimStart().startsWith(start));

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

function partsOf(content: unknown): Part[] {
	if (typeof content === "string") {
		return isSaid(content) ? [{ type: "text", text: content }] : [];
	}
	if (!Array.isArray(content)) return [];
	return content.flatMap((part): Part[] => {
		if (!isRecord(part)) return [];
		if (part.type === "text" && typeof part.text === "string") {
			return isSaid(part.text) ? [{ type: "text", text: part.text }] : [];
		}
		if (part.type === "tool-call" && typeof part.toolName === "string") {
			return [
				{ type: "function", function: { name: part.toolName, arguments: {} } },
			];
		}
		return [];
	});
}

function messageOf(message: unknown, role?: string): Message[] {
	if (typeof message === "string") {
		return role ? [{ role, content: partsOf(message) }] : [];
	}
	if (!isRecord(message)) return [];
	const from = typeof message.role === "string" ? message.role : role;
	// A tool's result comes as a message from the tool.
	if (!from || !ROLES.includes(from)) return [];
	const content = partsOf(message.content);
	return content.length ? [{ role: from, content }] : [];
}

/** What was said up to this call. Undefined when it isn't Mochi talking: eve also calls the
 * model to summarize a long chat, and that reads and writes tool data. */
export function messagesOf(
	input: { instructions?: unknown; messages: readonly unknown[] } | undefined,
): Message[] | undefined {
	if (!input) return undefined;
	const messages = [
		...[input.instructions]
			.flat()
			.flatMap((instructions) => messageOf(instructions, "system")),
		...input.messages.flatMap((message) => messageOf(message)),
	];
	const first = messages[0]?.role === "system" && messages[0].content[0];
	return first && first.type === "text" && MOCHI.test(first.text)
		? messages
		: undefined;
}

/** What it answered. */
export function replyOf(content: unknown): Message[] | undefined {
	const parts = partsOf(content);
	return parts.length ? [{ role: "assistant", content: parts }] : undefined;
}
