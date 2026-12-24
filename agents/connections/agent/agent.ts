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
		// None, on purpose: these chats never run out and never close. Left out, eve
		// would stop them at its own amount and after 30 days.
		sessionUsage: () => false,
		sessionTimeoutMs: false,
	},
});
