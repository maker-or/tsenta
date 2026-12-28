// The model Mochi answers with, and the one that takes over when it can't. Every agent in
// agents/ uses this.
// eve keeps which model wrote each step with the chat, and the chat shows it from there
// (src/lib/chat-models.ts).
import { createAnthropic } from "@ai-sdk/anthropic";
import { defineState } from "eve/context";
import {
	defaultCoreHarness,
	defineHarness,
	isModelCallError,
} from "eve/experimental/harness";
import { BACKUP_MODEL } from "../src/lib/chat-models";

/** How often Claude is tried for one step before the backup takes it. */
const TRIES = 3;
/** Claude that hasn't begun to answer by then counts as a failed try. */
const SILENT_MS = 20_000;
/** Anthropic, straight, with ANTHROPIC_API_KEY. A request it leaves unanswered fails. */
const anthropic = createAnthropic({
	fetch: (async (input, init) => {
		const silence = new AbortController();
		const timer = setTimeout(() => silence.abort(), SILENT_MS);
		try {
			return await fetch(input, {
				...init,
				signal: init?.signal
					? AbortSignal.any([init.signal, silence.signal])
					: silence.signal,
			});
		} catch (error) {
			if (!silence.signal.aborted || init?.signal?.aborted) throw error;
			// The words a lost connection has, so it counts as one.
			throw new TypeError("fetch failed", {
				cause: new Error("Anthropic did not answer in time"),
			});
		} finally {
			clearTimeout(timer);
		}
	}) as typeof fetch,
});
export const claude = anthropic("claude-haiku-5-5");

/** After this long no new try begins, however many are left. */
const ENOUGH_MS = 15_000;
/** How long the backup goes on before Claude is tried again. */
const REST_MS = 5 * 60_000;

/** Until when the backup answers. Kept with the chat, so not every step waits first. */
const backupUntil = defineState<number>("tsenta.backup-until", () => 0);

/**
 * Worth asking another model. What Claude won't answer, or can't fit, stays as it is:
 * asking elsewhere would get around a refusal, or fail again. Saying nothing is no
 * outage either: eve asks again by itself.
 */
function isOutage(error: unknown) {
	if (!isModelCallError(error)) return false;
	switch (error.reason.kind) {
		case "context_overflow":
		case "content_filtered":
		case "empty_response":
			return false;
		case "request_rejected":
			// Anthropic says "bad request" when our credit has run out.
			return /credit balance|billing|spend limit|usage limit/i.test(
				error.message,
			);
		default:
			return true;
	}
}

const isPassing = (error: unknown) =>
	isModelCallError(error) &&
	["rate_limit", "transient", "unknown"].includes(error.reason.kind);

const claudeThenBackup = defineHarness({
	async call(ctx, below) {
		const askBackup = () => below({ model: BACKUP_MODEL });
		let backupFailed = false;
		if (backupUntil.get() > Date.now()) {
			try {
				return await askBackup();
			} catch (error) {
				ctx.abortSignal?.throwIfAborted();
				if (ctx.hasEmittedOutput) throw error;
				// The free model has a low limit. Claude may be back by now.
				backupUntil.update(() => 0);
				backupFailed = true;
			}
		}

		const startedAt = Date.now();
		for (let tried = 1; ; tried++) {
			try {
				return await below({ timeout: { firstChunkMs: SILENT_MS } });
			} catch (error) {
				ctx.abortSignal?.throwIfAborted();
				// Half an answer is on screen already: another model can't finish it.
				if (ctx.hasEmittedOutput || !isOutage(error)) throw error;
				if (
					tried < TRIES &&
					isPassing(error) &&
					Date.now() - startedAt < ENOUGH_MS
				) {
					await new Promise((resolve) => setTimeout(resolve, 500 * tried));
					ctx.abortSignal?.throwIfAborted();
					continue;
				}
				if (backupFailed) throw error;
				backupUntil.update(() => Date.now() + REST_MS);
				try {
					return await askBackup();
				} catch (backupError) {
					ctx.abortSignal?.throwIfAborted();
					if (ctx.hasEmittedOutput) throw backupError;
					// Neither works. What Claude said is the reason, and the backup's limit
					// would have eve wait up to half a minute before it tries again.
					backupUntil.update(() => 0);
					throw error;
				}
			}
		}
	},
});

/** eve's own rules around it, so what they retry comes through here again. */
export const mochiHarness = {
	replace: defineHarness([defaultCoreHarness, claudeThenBackup]),
};
