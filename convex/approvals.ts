// The record of what each person said yes to. See `approvals` in schema.ts.
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { appError } from "./lib/errors";
import { applyPreferences, approvalKind, deadEnd } from "./schema";
import { modeOf } from "./store";

/** Longer than a call to Tsenta can take. After it, a yes left open was cut off. */
const IN_PROGRESS_MS = 2 * 60 * 1000;

/** Answers to the same question, so only one of them can be on its way. Otherwise a
 * yes to one resume could arrive after Tsenta wrote another. */
const RESUME_KINDS = ["resume", "redo", "original"] as const;

/** Record a button press. Refuses a second one while the first is being done. */
export const give = internalMutation({
	args: {
		userId: v.id("users"),
		kind: approvalKind,
		target: v.string(),
		seen: v.optional(v.string()),
	},
	handler: async (ctx, { userId, kind, target, seen }) => {
		const mode = await modeOf(ctx, userId);
		const lastOf = (one: typeof kind) =>
			ctx.db
				.query("approvals")
				.withIndex("by_target", (q) =>
					q
						.eq("userId", userId)
						.eq("mode", mode)
						.eq("kind", one)
						.eq("target", target),
				)
				.order("desc")
				.first();
		const last = await lastOf(kind);
		const isResume = RESUME_KINDS.some((one) => one === kind);
		const others = isResume
			? await Promise.all(
					RESUME_KINDS.filter((one) => one !== kind).map(lastOf),
				)
			: [];
		for (const approval of [last, ...others]) {
			if (!approval) continue;
			const { state, _creationTime } = approval;
			const underWay =
				state === "given" ||
				state === "used" ||
				// Its answer got lost, but it may still reach Tsenta.
				(state === "unknown" && approval !== last);
			if (underWay && Date.now() - _creationTime < IN_PROGRESS_MS) {
				throw appError("busy", "This is already on its way.");
			}
		}
		// An application is approved or sent once. A job can be started again, after the
		// last try at it was skipped or failed, and a resume can be redone.
		if (last?.state === "done" && kind !== "apply" && kind !== "redo") {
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
		if (
			approval?.state !== "given" ||
			approval.mode !== (await modeOf(ctx, approval.userId))
		) {
			throw new Error("There is no unused approval for this.");
		}
		await ctx.db.patch("approvals", id, { state: "used" });
		const { userId, mode, kind, target } = approval;
		return { userId, mode, kind, target };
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
		reason: v.optional(deadEnd),
	},
	handler: async (ctx, { id, ...result }) => {
		await ctx.db.patch("approvals", id, result);
	},
});

/** What the app knows about a person's applications that Tsenta doesn't say. */
export const known = internalQuery({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => {
		const mode = await modeOf(ctx, userId);
		const approvals = await ctx.db
			.query("approvals")
			.withIndex("by_user", (q) => q.eq("userId", userId).eq("mode", mode))
			.order("desc")
			.take(500);
		// Only the last press on a job counts.
		const lastPress = new Map<string, (typeof approvals)[number]>();
		for (const approval of approvals) {
			const { kind, target } = approval;
			if (kind === "apply" && !lastPress.has(target)) {
				lastPress.set(target, approval);
			}
		}
		// Their settings may have been changed for a job that was then refused, so the
		// first application after a change is the one that tells them.
		const settingsChanged: string[] = [];
		let untold = false;
		for (const { preferencesBefore, applicationId } of [...approvals].reverse()) {
			untold ||= preferencesBefore !== undefined;
			if (untold && applicationId) {
				settingsChanged.push(applicationId);
				untold = false;
			}
		}
		return {
			settingsChanged,
			/** Newest first. */
			refused: [...lastPress.values()].flatMap(({ target, state, reason }) =>
				state === "failed" && reason ? [{ jobId: target, reason }] : [],
			),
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
		(await modeOf(ctx, userId)),
});

export const setAuthorizationAnswered = internalMutation({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => {
		await ctx.db.patch("users", userId, {
			authorizationAnsweredIn: await modeOf(ctx, userId),
		});
	},
});
