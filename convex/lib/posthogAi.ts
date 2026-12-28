// Sends the AI SDK calls made in Convex to PostHog AI Observability. Set
// POSTHOG_PROJECT_TOKEN and POSTHOG_HOST on the deployment with `convex env set`.
import { OpenTelemetry } from "@ai-sdk/otel";
import { trace } from "@opentelemetry/api";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BasicTracerProvider } from "@opentelemetry/sdk-trace-base";
import { PostHogSpanProcessor } from "@posthog/ai/otel";

/** Longer than this and the work goes on without PostHog. */
const FLUSH_MS = 2_000;

function start(projectToken: string) {
	const processor = new PostHogSpanProcessor({
		projectToken,
		host: process.env.POSTHOG_HOST,
		// Keeps prompts, replies and tool data out: they hold the person's mail and jobs.
		privacyMode: true,
	});
	trace.setGlobalTracerProvider(
		new BasicTracerProvider({
			resource: resourceFromAttributes({ "service.name": "tsenta-convex" }),
			spanProcessors: [processor],
		}),
	);
	const integration = new OpenTelemetry({
		enrichSpan: ({ runtimeContext }) => ({
			"posthog.distinct_id":
				typeof runtimeContext?.distinctId === "string"
					? runtimeContext.distinctId
					: undefined,
			$ai_session_id:
				typeof runtimeContext?.sessionId === "string"
					? runtimeContext.sessionId
					: undefined,
		}),
	});
	return { processor, integration };
}

let started: ReturnType<typeof start> | undefined;
let warned = false;

/** Spread `options` into a generateText call, and await `flush` once it is done. */
export function aiTelemetry(distinctId: string, sessionId: string) {
	const projectToken = process.env.POSTHOG_PROJECT_TOKEN?.trim();
	if (!projectToken) {
		if (!warned) {
			warned = true;
			console.warn(
				"POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_PROJECT_TOKEN is configured",
			);
		}
		return { options: {}, flush: async () => {} };
	}
	started ??= start(projectToken);
	const { processor, integration } = started;
	return {
		options: {
			runtimeContext: { distinctId, sessionId },
			telemetry: {
				integrations: integration,
				includeRuntimeContext: { distinctId: true, sessionId: true },
			},
		},
		// A Convex action can end before the batch is sent.
		flush: async () => {
			let timer: ReturnType<typeof setTimeout> | undefined;
			await Promise.race([
				processor.forceFlush(),
				new Promise<void>((resolve) => {
					timer = setTimeout(resolve, FLUSH_MS);
				}),
			]).catch(() => {});
			clearTimeout(timer);
		},
	};
}
