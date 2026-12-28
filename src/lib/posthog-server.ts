import { PostHog } from "posthog-node";

// For Node server code only (the eve agents, server routes), never the browser.
// process.env, not import.meta.env: eve's server is not built by Vite.
let client: PostHog | null = null;
let warned = false;

/** Null when PostHog is not set up. After capturing, await
 * `client.flush().catch(() => {})` before the request ends. */
export function getPostHogClient(): PostHog | null {
	const token = process.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
	if (!token) {
		if (process.env.NODE_ENV !== "production" && !warned) {
			warned = true;
			console.warn(
				"VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
			);
		}
		return null;
	}

	client ??= new PostHog(token, {
		host: process.env.VITE_PUBLIC_POSTHOG_HOST,
		flushAt: 1,
		flushInterval: 0,
		requestTimeout: 2000,
		fetchRetryCount: 0,
		// PostHog Logs: only what is passed to client.logger is exported.
		logs: { serviceName: "tsenta-agents" },
	});
	return client;
}
