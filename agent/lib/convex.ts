import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import type { ToolContext } from "eve/tools";
import type { Id } from "../../convex/_generated/dataModel";
import type { AppErrorCode } from "../../convex/lib/errors";
import { TSENTA_SILENT } from "../../src/lib/unreachable";

function required(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is missing.`);
	return value;
}

export const convex = () => new ConvexHttpClient(required("VITE_CONVEX_URL"));

export const agentSecret = () => required("AGENT_SECRET");

/** Who the tool runs for: always the signed-in person, never the model's choice. */
export function caller(ctx: ToolContext) {
	const user = ctx.session.auth.current;
	if (user?.principalType !== "user") throw new Error("Nobody is signed in.");
	return { secret: agentSecret(), userId: user.principalId as Id<"users"> };
}

/** Runs a Convex call and gives the model only messages that are safe to repeat. */
export async function load<T>(call: () => Promise<T>): Promise<T> {
	try {
		return await call();
	} catch (error) {
		if (error instanceof ConvexError) {
			const { code, message } = error.data as {
				code: AppErrorCode;
				message: string;
			};
			throw new Error(code === "unavailable" ? TSENTA_SILENT : message);
		}
		console.error(error);
		throw new Error("This didn’t load. Try again.");
	}
}
