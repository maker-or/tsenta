// What pressing a button in the morning brief sends to Mochi, shared by the browser
// and the agent's channel. Like Apply (apply-press.ts), the message has a second part
// that isn't shown: which item of which brief it is about. The server looks that up in
// the person's own brief and tells Mochi what to do, so nothing private travels here.
import type { BriefContent, BriefPart } from "../../convex/lib/brief";

const BRIEF =
	/^\[Morning brief (\w+), (prepare|search|quiet) (\d)(?:, (interviews))?\]$/;

/** The parts Mochi can pick up. Reading opens the article itself. */
export type AskPart = Exclude<BriefPart, "reading">;
type Part = { type: string; text?: string };
export type BriefAsk = {
	text: string;
	part: AskPart;
	index: number;
	/** Said only where the part alone doesn't tell who takes it. */
	agent?: "interviews";
};

export function askAboutPrepare(
	item: BriefContent["prepare"][number],
	index: number,
): BriefAsk {
	const text = {
		interview: `Help me practise for my interview with ${item.company}. Ask me one question at a time.`,
		assessment: `Help me plan the assessment from ${item.company}.`,
		offer: `Go through the offer from ${item.company} with me.`,
		reminder: `Help me with what ${item.company} reminded me about.`,
		reply: `Help me answer the message from ${item.company}.`,
	}[item.kind];
	const practice = item.kind === "interview" || item.kind === "assessment";
	return {
		text,
		part: "prepare",
		index,
		...(practice && { agent: "interviews" }),
	};
}

export const askAboutSearch = (
	search: NonNullable<BriefContent["search"]>,
): BriefAsk => ({
	text: `Find ${search.focus} jobs from the past week, and tell me which one to look at first.`,
	part: "search",
	index: 0,
});

export const askForReferral = (
	item: BriefContent["quiet"][number],
	index: number,
): BriefAsk => ({
	text: `Who at ${item.company} could refer me for ${item.role}?`,
	part: "quiet",
	index,
});

export const briefMessage = (briefId: string, ask: BriefAsk) => [
	{ type: "text" as const, text: ask.text },
	{
		type: "text" as const,
		text: `[Morning brief ${briefId}, ${ask.part} ${ask.index}${ask.agent ? `, ${ask.agent}` : ""}]`,
	},
];

/** The item whose button sent this message, or null if it was typed. */
export function askedFromBrief(message: unknown) {
	// Typed messages have one part, whatever they say.
	if (!Array.isArray(message) || message.length !== 2) return null;
	const [, last] = message as Part[];
	const found = last.type === "text" && BRIEF.exec(last.text ?? "");
	if (!found) return null;
	const [, briefId, part, index, practice] = found;
	return {
		briefId,
		part: part as AskPart,
		index: Number(index),
		/** Which Mochi it is for. */
		agent: practice
			? ("interviews" as const)
			: part === "quiet"
				? ("connections" as const)
				: ("general" as const),
	};
}
