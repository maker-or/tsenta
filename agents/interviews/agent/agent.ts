import { defineAgent } from "eve";
import { claude, mochiHarness } from "../../../agent-shared/backup-model";

export default defineAgent({
	// Straight to Anthropic, with ANTHROPIC_API_KEY.
	model: claude,
	// A free Nvidia model takes over when Claude keeps failing.
	experimental: { harness: mochiHarness },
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
