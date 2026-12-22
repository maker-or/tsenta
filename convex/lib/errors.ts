import { ConvexError } from "convex/values";

export type AppErrorCode =
	| "signed_out"
	| "reconnect"
	| "code_expired"
	| "tsenta"
	| "unavailable";

/** An error whose message is safe to show the user. */
export function appError(code: AppErrorCode, message: string) {
	return new ConvexError({ code, message });
}
