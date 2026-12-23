import { ConvexError } from "convex/values";

export type AppErrorCode =
	| "signed_out"
	| "reconnect"
	| "code_expired"
	| "tsenta"
	/** Tsenta said no, and asking again won't change that. */
	| "refused"
	| "unavailable"
	| "busy"
	| "changed";

/** An error whose message is safe to show the user. */
export function appError(code: AppErrorCode, message: string) {
	return new ConvexError({ code, message });
}
