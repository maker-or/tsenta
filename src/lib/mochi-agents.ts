// The Mochis someone can talk to: each has its own instructions, tools and costume
// (agent-shared/mochis/). How a chat is opened decides who starts it and which agent in
// agents/ keeps it. From there they hand it to each other with switch_mochi. The morning
// brief is made by an agent of its own (convex/briefAgent.ts), which nobody talks to.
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
