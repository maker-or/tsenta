// A stand-in for Tsenta, used while TSENTA_MODE is "sandbox". It answers the same
// calls with made-up jobs and a made-up person, and never contacts Tsenta or an
// employer. convex/http.ts serves it; lib/tsenta.ts calls it.
import { v } from "convex/values";
import { fromJSONSchema, type ZodType } from "zod";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import schemas from "./lib/sandbox/schemas.json";
import {
	arrive,
	FREE_APPLICATIONS,
	newAccount,
	TOOLS,
	ToolRefused,
} from "./lib/sandbox/tools";
import { sandboxStatus } from "./schema";

const inputs = new Map<string, ZodType>();

/** Tsenta's own published input rules for a tool. */
function inputRules(tool: keyof typeof schemas): ZodType {
	let rules = inputs.get(tool);
	if (!rules) {
		rules = fromJSONSchema(
			schemas[tool].input as Parameters<typeof fromJSONSchema>[0],
		);
		inputs.set(tool, rules);
	}
	return rules;
}

async function accountOf(ctx: MutationCtx, userId: Id<"users">) {
	const find = () =>
		ctx.db
			.query("sandboxAccounts")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.unique();
	const existing = await find();
	if (existing) return existing;
	await ctx.db.insert("sandboxAccounts", newAccount(userId));
	const created = await find();
	if (!created) throw new Error("The new sandbox account is missing.");
	return created;
}

/** One tool call, answered with the status and body Tsenta would send. */
export const callTool = internalMutation({
	args: { userId: v.id("users"), tool: v.string(), input: v.any() },
	returns: v.object({ status: v.number(), body: v.any() }),
	handler: async (ctx, { userId, tool, input }) => {
		if (!Object.hasOwn(TOOLS, tool)) {
			return {
				status: 404,
				body: {
					error: "unknown_tool",
					message: `The sandbox has no tool named ${tool}.`,
				},
			};
		}
		const parsed = inputRules(tool as keyof typeof schemas).safeParse(input);
		if (!parsed.success) {
			return {
				status: 400,
				body: {
					error: "invalid_input",
					message: "The input doesn’t match this tool.",
					issues: parsed.error.issues.map(({ path, message }) => ({
						path: path.map(String),
						message,
					})),
				},
			};
		}
		try {
			const account = await accountOf(ctx, userId);
			const result = await TOOLS[tool](
				ctx,
				account,
				parsed.data as Record<string, unknown>,
			);
			return { status: 200, body: { tool, ok: true, result } };
		} catch (error) {
			// Tools refuse before they write anything, so nothing is half done.
			if (!(error instanceof ToolRefused)) throw error;
			return {
				status: 422,
				body: { tool, ok: false, error: "tool_error", message: error.message },
			};
		}
	},
});

/** Runs when a wait ends. Does nothing if the application moved on meanwhile. */
export const advance = internalMutation({
	args: {
		id: v.id("sandboxApplications"),
		step: v.number(),
		to: sandboxStatus,
	},
	handler: async (ctx, { id, step, to }) => {
		const application = await ctx.db.get("sandboxApplications", id);
		if (application?.step === step) await arrive(ctx, application, to);
	},
});

/**
 * Start the sandbox over for everyone on this deployment:
 *   bunx convex run sandbox:reset
 *   bunx convex run sandbox:reset '{"remaining": 0}'   # nothing left to apply with
 */
export const reset = internalMutation({
	args: { remaining: v.optional(v.number()) },
	handler: async (ctx, { remaining = FREE_APPLICATIONS }) => {
		for (const row of await ctx.db.query("sandboxApplications").take(2000)) {
			await ctx.db.delete("sandboxApplications", row._id);
		}
		for (const row of await ctx.db.query("approvals").take(2000)) {
			if (row.mode === "sandbox") await ctx.db.delete("approvals", row._id);
		}
		for (const row of await ctx.db.query("sandboxAccounts").take(500)) {
			await ctx.db.replace("sandboxAccounts", row._id, {
				...newAccount(row.userId),
				remaining,
			});
			const user = await ctx.db.get("users", row.userId);
			if (user?.authorizationAnsweredIn === "sandbox") {
				await ctx.db.patch("users", user._id, {
					authorizationAnsweredIn: undefined,
				});
			}
		}
	},
});
