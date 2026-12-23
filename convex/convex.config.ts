import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
	env: {
		// 32 random bytes, base64. Encrypts Tsenta credentials at rest.
		// Set per deployment: openssl rand -base64 32 | bunx convex env set TOKEN_ENCRYPTION_KEY
		TOKEN_ENCRYPTION_KEY: v.string(),
		// Proves a call to convex/agent.ts comes from our own agent server. The same
		// value is AGENT_SECRET in the web app's server environment.
		AGENT_SECRET: v.string(),
		// Where Tsenta calls go: "sandbox" is our own stand-in (convex/sandbox.ts),
		// "live" is the real Tsenta. Required, so no deployment picks one by accident.
		TSENTA_MODE: v.union(v.literal("sandbox"), v.literal("live")),
	},
});
