import { ConvexError } from "convex/values";

export type AppErrorCode =
	| "signed_out"
	| "reconnect"
	| "code_expired"
	| "tsenta"
	/** Tsenta said no, and asking again won't change that. */
	| "refused"
	/** The same, for a reason the app has its own words for. */
	| "job_closed"
	| "site_unsupported"
	| "out_of_coins"
	/** Nothing works until they add a resume on Tsenta. */
	| "no_resume"
	| "unavailable"
	| "busy"
	| "changed";

/** An error whose message is safe to show the user. */
export function appError(code: AppErrorCode, message: string) {
	return new ConvexError({ code, message });
}
