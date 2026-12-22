import { defineAgent } from "eve";

export default defineAgent({
	// Free model on Vercel AI Gateway, for testing the interface only: its
	// provider may keep prompts and replies. Before real people use this, go back
	// to anthropic("claude-haiku-5-5") from "eve/models/anthropic".
	model: "nvidia/nemotron-3.5-lightning-free",
	// No shell, files or web: the agent only has the tools in agent/tools/.
	defaultTools: false,
	limits: {
		// Stops a runaway chat from spending the model credit.
		sessionUsage: ({ window }) =>
			window.inputTokens - window.cacheReadTokens >= 1_000_000 ||
			window.outputTokens >= 100_000,
	},
});
