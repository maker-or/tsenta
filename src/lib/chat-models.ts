// The models that can answer in the chat, for the agents and for what the chat shows.
import type { SessionView } from "eve/events";
import { runs } from "eve/events";

/** Free, from Nvidia, through Vercel's AI Gateway. */
export const BACKUP_MODEL = "nvidia/nemotron-3.5-lightning-free";

export type ChatModel = "claude" | "backup";

const modelOf = (id: string): ChatModel =>
	id.includes("nemotron") ? "backup" : "claude";

/** Which model wrote each step of a reply, and which one is at it now. */
export function modelsIn(view: SessionView, turnId: string | undefined) {
	const steps = new Map<number, ChatModel>();
	let latest: ChatModel | undefined;
	if (!turnId) return { steps, latest };
	for (const run of runs(view, { turnId })) {
		if (!run.modelId || run.step === undefined) continue;
		latest = modelOf(run.modelId);
		steps.set(run.step, latest);
	}
	return { steps, latest };
}
