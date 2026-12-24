import { defineAgent } from "eve";
import { anthropic } from "eve/models/anthropic";

export default defineAgent({
	// Straight to Anthropic, with ANTHROPIC_API_KEY.
	model: anthropic("claude-haiku-5-5"),
	// No shell, files or web: the agent only has the tools in agent/tools/.
	defaultTools: false,
	// A long chat is summarized and goes on, instead of filling up. Haiku can hold
	// ten times this, but costs five times as much past 100,000 tokens.
	modelContextWindowTokens: 100_000,
	limits: {
		// Only a runaway chat gets here: about $1.50 of Haiku. The chat tells the person
		// that amount (src/components/agent-chat.tsx), so change both.
		sessionUsage: ({ window }) =>
			window.inputTokens - window.cacheReadTokens >= 10_000_000 ||
			window.outputTokens >= 1_000_000,
	},
});
