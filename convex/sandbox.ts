// A stand-in for Tsenta, used by everyone whose mode is "sandbox". It answers the same
// calls with made-up jobs and a made-up person, and never contacts Tsenta or an
// employer. convex/http.ts serves it; lib/tsenta.ts calls it.
import { v } from "convex/values";
import { fromJSONSchema, type ZodType } from "zod";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
	internalAction,
	internalMutation,
	type MutationCtx,
} from "./_generated/server";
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

const RESET_TABLES = [
	"sandboxApplications",
	"approvals",
	"sandboxAccounts",
	"users",
] as const;
const resetTable = v.union(...RESET_TABLES.map((name) => v.literal(name)));

/**
 * Start the sandbox over for everyone on this deployment, however much there is.
 * Prints what it cleared once it is all done, so a second run should print zeros
 * for everything but the accounts, which start over instead of going away:
 *   bunx convex run sandbox:reset
 *   bunx convex run sandbox:reset '{"remaining": 0}'   # nothing left to apply with
 */
export const reset = internalAction({
	args: { remaining: v.optional(v.number()) },
	handler: async (
		ctx,
		{ remaining = FREE_APPLICATIONS },
	): Promise<Record<(typeof RESET_TABLES)[number], number>> => {
		const cleared = {
			sandboxApplications: 0,
			approvals: 0,
			sandboxAccounts: 0,
			users: 0,
		};
		for (const table of RESET_TABLES) {
			let cursor: string | null = null;
			do {
				const page: { count: number; next: string | null } =
					await ctx.runMutation(internal.sandbox.resetPage, {
						table,
						cursor,
						remaining,
					});
				cleared[table] += page.count;
				cursor = page.next;
			} while (cursor !== null);
		}
		return cleared;
	},
});

/** Clears one page of a table. What belongs to the real Tsenta stays. */
export const resetPage = internalMutation({
	args: {
		table: resetTable,
		cursor: v.union(v.string(), v.null()),
		remaining: v.number(),
	},
	handler: async (ctx, { table, cursor, remaining }) => {
		const options = { cursor, numItems: 200 };
		let count = 0;
		const done = (result: { isDone: boolean; continueCursor: string }) => ({
			count,
			next: result.isDone ? null : result.continueCursor,
		});
		switch (table) {
			case "sandboxApplications": {
				const result = await ctx.db.query(table).paginate(options);
				for (const row of result.page) {
					await ctx.db.delete(table, row._id);
					count++;
				}
				return done(result);
			}
			case "approvals": {
				const result = await ctx.db.query(table).paginate(options);
				for (const row of result.page) {
					if (row.mode !== "sandbox") continue;
					await ctx.db.delete(table, row._id);
					count++;
				}
				return done(result);
			}
			case "sandboxAccounts": {
				const result = await ctx.db.query(table).paginate(options);
				for (const row of result.page) {
					await ctx.db.replace(table, row._id, {
						...newAccount(row.userId),
						remaining,
					});
					count++;
				}
				return done(result);
			}
			case "users": {
				const result = await ctx.db.query(table).paginate(options);
				for (const row of result.page) {
					if (row.authorizationAnsweredIn !== "sandbox") continue;
					await ctx.db.patch(table, row._id, {
						authorizationAnsweredIn: undefined,
					});
					count++;
				}
				return done(result);
			}
		}
	},
});
