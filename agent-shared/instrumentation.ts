// Sends every Mochi's model and tool calls to PostHog AI Observability. Each agent in
// agents/ uses this one file. A chat is a session and a turn is a trace.
// What people write and what Mochi answers is sent (ai-messages.ts picks it out).
// What a tool was given or returned never is, nor an error's own words, which can quote it:
// that is raw Tsenta data, such as resumes and mail.
import { getCurrentAuth } from "eve/context";
import {
	defineInstrumentation,
	type InstrumentationEvent,
} from "eve/instrumentation";
import type { MochiAgent } from "../src/lib/mochi-agents";
import { getPostHogClient } from "../src/lib/posthog-server";
import { messagesOf, replyOf } from "./ai-messages";
import { mochiTold } from "./mochis/instructions";

type Scope = InstrumentationEvent<"model.call.started">["scope"];
type ModelCall = {
	startedAt: number;
	model: string;
	provider: string;
	messages: ReturnType<typeof messagesOf>;
	mochi?: MochiAgent;
};

/**
 * The version each file in mochis/ has under Prompts in PostHog. After changing one,
 * publish it there and raise its number here.
 */
const PROMPT_VERSIONS: Record<MochiAgent, number> = {
	general: 4,
	interviews: 4,
	connections: 4,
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
	getPostHogClient()?.captureAi({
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

export const mochiInstrumentation = defineInstrumentation({
	tracePolicy: () => ({
		emit: true,
		recordInputs: true,
		recordOutputs: true,
	}),
	events: {
		"model.call.started": (event) => {
			const messages = messagesOf(event.input);
			const [told] = messages?.[0]?.content ?? [];
			modelCalls.set(event.idempotencyKey, {
				startedAt: Date.now(),
				model: event.model.modelId,
				// "anthropic.messages" is priced as "anthropic".
				provider: event.model.provider.split(".")[0],
				messages,
				// A chat can switch between them, even within one reply.
				mochi: told?.type === "text" ? mochiTold(told.text) : undefined,
			});
		},
		"model.call.settled": (event) => {
			const call = modelCalls.get(event.idempotencyKey);
			modelCalls.delete(event.idempotencyKey);
			const shared = {
				$ai_span_id: event.idempotencyKey,
				$ai_model: call?.model,
				$ai_provider: call?.provider,
				$ai_input: call?.messages,
				...(call?.mochi && {
					$ai_prompt_name: `mochi-${call.mochi}`,
					$ai_prompt_version: PROMPT_VERSIONS[call.mochi],
					// Which Mochi it was.
					$ai_span_name: `mochi-${call.mochi}`,
				}),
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
				$ai_output_choices: call?.messages && replyOf(event.content),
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
