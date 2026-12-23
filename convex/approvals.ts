// The record of what each person said yes to. See `approvals` in schema.ts.
import { v } from "convex/values";
import { env, internalMutation, internalQuery } from "./_generated/server";
import { appError } from "./lib/errors";
import { applyPreferences, approvalKind } from "./schema";

/** Longer than a call to Tsenta can take. After it, a yes left open was cut off. */
const IN_PROGRESS_MS = 2 * 60 * 1000;

/** Record a button press. Refuses a second one while the first is being done. */
export const give = internalMutation({
	args: {
		userId: v.id("users"),
		kind: approvalKind,
		target: v.string(),
		seen: v.optional(v.string()),
	},
	handler: async (ctx, { userId, kind, target, seen }) => {
		const mode = env.TSENTA_MODE;
		const last = await ctx.db
			.query("approvals")
			.withIndex("by_target", (q) =>
				q
					.eq("userId", userId)
					.eq("mode", mode)
					.eq("kind", kind)
					.eq("target", target),
			)
			.order("desc")
			.first();
		if (
			last &&
			(last.state === "given" || last.state === "used") &&
			Date.now() - last._creationTime < IN_PROGRESS_MS
		) {
			throw appError("busy", "This is already on its way.");
		}
		// An application is approved or sent once. Only a job can be started again,
		// after the last try at it was skipped or failed.
		if (last?.state === "done" && kind !== "apply") {
			throw appError("busy", "This is already done.");
		}
		return await ctx.db.insert("approvals", {
			userId,
			mode,
			kind,
			target,
			seen,
			state: "given",
		});
	},
});

/** Spend a yes. It works once, and only in the mode it was given in. */
export const use = internalMutation({
	args: { id: v.id("approvals") },
	handler: async (ctx, { id }) => {
		const approval = await ctx.db.get("approvals", id);
		if (approval?.state !== "given" || approval.mode !== env.TSENTA_MODE) {
			throw new Error("There is no unused approval for this.");
		}
		await ctx.db.patch("approvals", id, { state: "used" });
		const { userId, kind, target } = approval;
		return { userId, kind, target };
	},
});

export const keepPreferences = internalMutation({
	args: { id: v.id("approvals"), preferencesBefore: applyPreferences },
	handler: async (ctx, { id, preferencesBefore }) => {
		await ctx.db.patch("approvals", id, { preferencesBefore });
	},
});

export const settle = internalMutation({
	args: {
		id: v.id("approvals"),
		state: v.union(
			v.literal("done"),
			v.literal("failed"),
			v.literal("unknown"),
		),
		applicationId: v.optional(v.string()),
		pausesOnForm: v.optional(v.boolean()),
	},
	handler: async (ctx, { id, ...result }) => {
		await ctx.db.patch("approvals", id, result);
	},
});

/** What the app knows about a person's applications that Tsenta doesn't say. */
export const known = internalQuery({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => {
		const approvals = await ctx.db
			.query("approvals")
			.withIndex("by_user", (q) =>
				q.eq("userId", userId).eq("mode", env.TSENTA_MODE),
			)
			.order("desc")
			.take(500);
		return {
			pausesOnForm: approvals.flatMap(({ applicationId, pausesOnForm }) =>
				applicationId && pausesOnForm !== undefined
					? [{ applicationId, pausesOnForm }]
					: [],
			),
			// Including ones whose answer got lost. Tsenta only says such a form is
			// moving if it was sent: otherwise it still waits for the person.
			submitted: approvals
				.filter(({ kind, state }) => kind === "submit" && state !== "failed")
				.map(({ target }) => target),
		};
	},
});

export const authorizationAnswered = internalQuery({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) =>
		(await ctx.db.get("users", userId))?.authorizationAnsweredIn ===
		env.TSENTA_MODE,
});

export const setAuthorizationAnswered = internalMutation({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => {
		await ctx.db.patch("users", userId, {
			authorizationAnsweredIn: env.TSENTA_MODE,
		});
	},
});
