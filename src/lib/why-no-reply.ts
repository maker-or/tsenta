import { ClientError, SessionFailedError, TurnFailedError } from "eve/client";

/** Why Mochi didn't answer, as far as the person needs to know. */
export type NoReply = "offline" | "busy" | "ours" | "unknown";

export const NO_REPLY: Record<NoReply, string> = {
	offline: "You’re offline. Check your internet and try again.",
	busy: "I’m getting a lot of messages right now. Try again in a minute.",
	// Our model credit or key. Nothing the person did, and nothing about their coins.
	ours: "I can’t reply right now. It’s a problem on our side, and your coins are safe.",
	unknown: "Something went wrong",
};

// eve names the failures it recognizes, and otherwise passes on the provider's words.
const OURS =
	/credit|billing|budget|quota|api key|credential|authentication|free tier users|model not found/i;
const BUSY = /rate.?limit|overloaded|too many requests|throttled|unavailable/i;

export function whyNoReply(
	error: Error | undefined,
	/** What the chat's own record says, when it was reopened after the failure. */
	recorded?: { name?: string; message: string },
): NoReply {
	const info =
		error && (TurnFailedError.is(error) || SessionFailedError.is(error))
			? error.info
			: error
				? undefined
				: recorded;
	if (info) {
		const words = `${info.name ?? ""} ${info.message}`;
		// First: "rate limit" and "credit check throttled" pass by themselves.
		if (BUSY.test(words)) return "busy";
		return OURS.test(words) ? "ours" : "unknown";
	}
	if (error && ClientError.is(error)) {
		return error.status === 429 || error.status === 503 ? "busy" : "unknown";
	}
	return error && !navigator.onLine ? "offline" : "unknown";
}
