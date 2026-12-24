// The agents someone can talk to. They are all Mochi, each with its own folder in
// agents/ (agent.ts, instructions, tools) and its own costume. How a chat is opened
// decides which one it is with, for good. The morning brief has an agent of its own (convex/briefAgent.ts), which nobody talks to.
import { askedFromBrief } from "./brief-ask";

export const MOCHI_AGENTS = [
	/** Anything on the platform. */
	"general",
	/** One interview or assessment. */
	"interviews",
	/** Someone at a company who could refer them. */
	"connections",
] as const;
export type MochiAgent = (typeof MOCHI_AGENTS)[number];

export const isMochiAgent = (name: unknown): name is MochiAgent =>
	MOCHI_AGENTS.some((agent) => agent === name);

/** Who answers a chat that opens with this message. */
export function agentFor(firstMessage: unknown): MochiAgent {
	return askedFromBrief(firstMessage)?.agent ?? "general";
}
