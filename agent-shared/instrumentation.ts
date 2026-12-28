// Sends every Mochi's model and tool calls to PostHog AI Observability. Each agent in
// agents/ uses this one file. A chat is a session and a turn is a trace.
// Only models, tokens, timings, tool names and error codes are sent: never what was said,
// what a tool was given or returned, or an error's own words, which can quote them.
import { getCurrentAuth } from "eve/context";
import {
	defineInstrumentation,
	type InstrumentationEvent,
} from "eve/instrumentation";
import { getPostHogClient } from "../src/lib/posthog-server";

type Scope = InstrumentationEvent<"model.call.started">["scope"];
type ModelCall = {
	startedAt: number;
	model: string;
	provider: string;
};

/** A model call starts and settles in the same process, so this stays in memory. */
const modelCalls = new Map<string, ModelCall>();

/** The signed-in person the turn runs for, and the ids that group it. */
function about(scope: Scope) {
	const auth = getCurrentAuth();
	const userId = auth?.principalType === "user" ? auth.principalId : undefined;
	return {
		distinctId: userId ?? scope.rootSessionId,
		properties: {
			$ai_session_id: scope.rootSessionId,
			$ai_trace_id: `${scope.sessionId}:${scope.turnId ?? scope.runId}`,
			...(!userId && { $process_person_profile: false }),
		},
	};
}

function send(event: string, scope: Scope, properties: Record<string, unknown>) {
	const { distinctId, properties: ids } = about(scope);
	getPostHogClient()?.capture({
		distinctId,
		event,
		properties: { ...ids, ...properties },
	});
}

/** A line for PostHog Logs. Ids, names and counts only: never what was said. */
function log(
	level: "info" | "warn",
	body: string,
	scope: Scope,
	attributes: Record<string, string | number | undefined>,
) {
	const auth = getCurrentAuth();
	getPostHogClient()?.logger[level](body, {
		// Puts the line on the person's profile.
		...(auth?.principalType === "user" && {
			posthogDistinctId: auth.principalId,
		}),
		chat_session_id: scope.rootSessionId,
		...attributes,
	});
}

export default defineInstrumentation({
	// They hold the person's mail, resume and job search. With both off, eve leaves the
	// content out of the events below altogether.
	tracePolicy: () => ({
		emit: true,
		recordInputs: false,
		recordOutputs: false,
	}),
	events: {
		"model.call.started": (event) => {
			modelCalls.set(event.idempotencyKey, {
				startedAt: Date.now(),
				model: event.model.modelId,
				// "anthropic.messages" is priced as "anthropic".
				provider: event.model.provider.split(".")[0],
			});
		},
		"model.call.settled": (event) => {
			const call = modelCalls.get(event.idempotencyKey);
			modelCalls.delete(event.idempotencyKey);
			const shared = {
				$ai_span_id: event.idempotencyKey,
				$ai_model: call?.model,
				$ai_provider: call?.provider,
				...(call && { $ai_latency: (Date.now() - call.startedAt) / 1000 }),
			};
			if (event.outcome === "failed") {
				log("warn", "mochi model call failed", event.scope, {
					model: call?.model,
					error_type: event.errorType,
				});
				send("$ai_generation", event.scope, {
					...shared,
					$ai_is_error: true,
					$ai_error: event.errorType,
				});
				return;
			}
			const { usage } = event;
			log("info", "mochi model call finished", event.scope, {
				model: call?.model,
				finish_reason: event.finishReason,
				input_tokens: usage.inputTokens,
				output_tokens: usage.outputTokens,
			});
			send("$ai_generation", event.scope, {
				...shared,
				$ai_input_tokens: usage.inputTokens,
				$ai_output_tokens: usage.outputTokens,
				$ai_cache_read_input_tokens: usage.inputTokenDetails?.cacheReadTokens,
				$ai_cache_creation_input_tokens:
					usage.inputTokenDetails?.cacheWriteTokens,
				// The input count above already includes the cached tokens.
				$ai_cache_reporting_exclusive: false,
				$ai_stop_reason: event.finishReason,
			});
		},
		// A tool can wait for an approval in between, so its start is kept by eve.
		"call.requested": (event, ctx) => {
			ctx.state.set({
				startedAt: Date.now(),
				name: event.toolName,
			});
		},
		"call.settled": (event, ctx) => {
			const call = ctx.state.get() as
				| { startedAt: number; name: string }
				| undefined;
			log(
				event.outcome === "failed" ? "warn" : "info",
				"mochi tool call settled",
				event.scope,
				{
					tool_name: call?.name,
					outcome: event.outcome,
					...(event.outcome === "failed" && { error_code: event.errorCode }),
				},
			);
			send("$ai_span", event.scope, {
				$ai_span_id: event.idempotencyKey,
				$ai_parent_id: about(event.scope).properties.$ai_trace_id,
				$ai_span_name: call?.name,
				$ai_latency:
					event.durationMs !== undefined
						? event.durationMs / 1000
						: call && (Date.now() - call.startedAt) / 1000,
				...(event.outcome === "failed" && {
					$ai_is_error: true,
					$ai_error: event.errorCode,
				}),
			});
		},
	},
	// eve calls this before a session goes idle.
	flush: async () => {
		await getPostHogClient()
			?.flush()
			.catch(() => {});
	},
});
