// When each person's morning brief is made, and reading it. The brief itself is
// written by briefAgent.ts.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
	internalMutation,
	internalQuery,
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
} from "./_generated/server";
import { findSession } from "./auth";
import {
	BRIEF_MINUTES,
	type BriefContent,
	briefContent,
	localTime,
	nextMorning,
	RECENT_DAYS,
} from "./lib/brief";
import { appError } from "./lib/errors";
import { modeOf } from "./store";

/** Longer than the slowest brief, so one that broke off doesn't wait forever. */
const GIVE_UP_MS = 4 * 60_000;
/** A brief that failed is tried again by itself, but not all day long. */
const MAX_TRIES = 3;
const TRY_AGAIN_MS = 2 * 60_000;
/** Each one costs us money, so asking for it again and again ends somewhere. */
const MAX_TRIES_ASKED = 10;
/** Nobody hears about the same company again within this many briefs. */
const REMEMBERED_BRIEFS = 7;

const args = { sessionToken: v.string(), zone: v.string() };

async function register(
	ctx: MutationCtx,
	{ sessionToken, zone }: { sessionToken: string; zone: string },
) {
	const session = await findSession(ctx, sessionToken);
	if (!session) throw appError("signed_out", "Sign in to continue.");
	const { userId } = session;
	let nextAt: number;
	try {
		nextAt = nextMorning(Date.now(), zone);
	} catch {
		// The clock can't be read in a place that doesn't exist.
		throw appError("changed", "Check your time zone.");
	}
	const existing = await ctx.db
		.query("briefSchedules")
		.withIndex("by_user", (q) => q.eq("userId", userId))
		.unique();
	const schedule = { userId, zone, nextAt };
	if (!existing) await ctx.db.insert("briefSchedules", schedule);
	else if (existing.zone !== zone) {
		await ctx.db.replace("briefSchedules", existing._id, schedule);
	}
	return userId;
}

/** Whether there is anything in it to show. */
const saysSomething = ({ prepare, search, quiet, reading }: BriefContent) =>
	prepare.length > 0 ||
	search !== undefined ||
	quiet.length > 0 ||
	reading.length > 0;

async function begin(
	ctx: MutationCtx,
	id: Id<"morningBriefs">,
	attempt: number,
) {
	await ctx.scheduler.runAfter(0, internal.briefAgent.generate, {
		id,
		attempt,
	});
	await ctx.scheduler.runAfter(GIVE_UP_MS, internal.briefs.finish, {
		id,
		attempt,
	});
}

async function briefOf(ctx: QueryCtx, userId: Id<"users">, day: string) {
	const mode = await modeOf(ctx, userId);
	const rows = await ctx.db
		.query("morningBriefs")
		.withIndex("by_day", (q) => q.eq("userId", userId).eq("day", day))
		.collect();
	return rows.find((row) => row.mode === mode);
}

/** Today's brief, started now if nobody has. One a day in each mode, on however many
 * devices. */
async function claim(ctx: MutationCtx, userId: Id<"users">, day: string) {
	const mode = await modeOf(ctx, userId);
	const existing = await briefOf(ctx, userId, day);
	if (existing) return existing;
	const id = await ctx.db.insert("morningBriefs", {
		userId,
		day,
		mode,
		status: "pending",
		tries: 1,
	});
	await begin(ctx, id, 1);
	return { _id: id, status: "pending" as const, tries: 1 };
}

/**
 * The app is open: keeps the 8 AM brief where the person is now. If 8 AM has passed
 * without one, as on their first day, it is made now.
 */
export const expect = mutation({
	args,
	handler: async (ctx, input) => {
		const userId = await register(ctx, input);
		const today = localTime(Date.now(), input.zone);
		if (today.minutes >= BRIEF_MINUTES) await claim(ctx, userId, today.day);
	},
});

/** They asked for today's brief, whatever the time. One there already is kept. */
export const start = mutation({
	args,
	handler: async (ctx, input) => {
		const userId = await register(ctx, input);
		const { day } = localTime(Date.now(), input.zone);
		const { _id: id, status, tries } = await claim(ctx, userId, day);
		if (status !== "failed" || tries >= MAX_TRIES_ASKED) return null;
		await ctx.db.patch("morningBriefs", id, {
			status: "pending",
			tries: tries + 1,
		});
		await begin(ctx, id, tries + 1);
		return null;
	},
});

/** How far the brief of this day is. Null when nobody has started it. */
export const statusOn = query({
	args: { sessionToken: v.string(), day: v.string() },
	handler: async (ctx, { sessionToken, day }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) throw appError("signed_out", "Sign in to continue.");
		const row = await briefOf(ctx, session.userId, day);
		if (!row) return null;
		if (row.status !== "ready") return row.status;
		return row.content && saysSomething(row.content) ? "ready" : "empty";
	},
});

/**
 * The last brief that is ready. It stays until the next one comes. One that failed, is
 * still being made, or has nothing in it never shows, and neither does one from more than
 * three days ago.
 */
async function latestBrief(ctx: QueryCtx, userId: Id<"users">) {
	const oldest = new Date(Date.now() - RECENT_DAYS * 86_400_000)
		.toISOString()
		.slice(0, 10);
	const rows = await ctx.db
		.query("morningBriefs")
		.withIndex("by_day", (q) => q.eq("userId", userId).gte("day", oldest))
		.order("desc")
		// There can be one for each mode on a day.
		.take(2 * REMEMBERED_BRIEFS);
	const current = await modeOf(ctx, userId);
	for (const { _id, day, mode, status, content } of rows) {
		if (mode !== current || status !== "ready" || !content) continue;
		if (saysSomething(content)) {
			return { id: _id, day, sandbox: mode === "sandbox", content };
		}
	}
	return null;
}

export const latest = query({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) throw appError("signed_out", "Sign in to continue.");
		return await latestBrief(ctx, session.userId);
	},
});

/** The same brief, for Mochi to talk about. */
export const latestFor = internalQuery({
	args: { userId: v.id("users") },
	handler: (ctx, { userId }) => latestBrief(ctx, userId),
});

/** Runs every minute: starts the brief for everyone whose 8 AM has come. */
export const due = internalMutation({
	args: {},
	handler: async (ctx) => {
		const now = Date.now();
		const rows = await ctx.db
			.query("briefSchedules")
			.withIndex("by_next", (q) => q.lte("nextAt", now))
			.take(50);
		for (const row of rows) {
			const { userId, zone } = row;
			const signedIn = await ctx.db
				.query("sessions")
				.withIndex("by_user", (q) => q.eq("userId", userId))
				.first();
			if (!signedIn) {
				await ctx.db.delete("briefSchedules", row._id);
				continue;
			}
			const today = localTime(now, zone);
			if (today.minutes >= BRIEF_MINUTES) await claim(ctx, userId, today.day);
			await ctx.db.patch("briefSchedules", row._id, {
				nextAt: nextMorning(now, zone),
			});
		}
		if (rows.length === 50) {
			await ctx.scheduler.runAfter(0, internal.briefs.due, {});
		}
	},
});

/** What the brief agent starts from. Null when there is nothing left to do. */
export const pending = internalQuery({
	args: { id: v.id("morningBriefs"), attempt: v.number() },
	handler: async (ctx, { id, attempt }) => {
		const row = await ctx.db.get("morningBriefs", id);
		if (row?.status !== "pending" || row.tries !== attempt) return null;
		const earlier = (
			await ctx.db
				.query("morningBriefs")
				.withIndex("by_day", (q) =>
					q.eq("userId", row.userId).lt("day", row.day),
				)
				.order("desc")
				.take(2 * REMEMBERED_BRIEFS)
		)
			.flatMap(({ mode, content }) =>
				mode === row.mode && content ? [content] : [],
			)
			.slice(0, REMEMBERED_BRIEFS);
		const schedule = await ctx.db
			.query("briefSchedules")
			.withIndex("by_user", (q) => q.eq("userId", row.userId))
			.unique();
		return {
			userId: row.userId,
			zone: schedule?.zone ?? "UTC",
			mode: row.mode,
			day: row.day,
			earlier: {
				focuses: earlier
					.flatMap(({ search }) => (search ? [search.focus] : []))
					.slice(0, 3),
				nudged: earlier.flatMap(({ quiet }) =>
					quiet.map(({ company }) => company),
				),
				read: earlier.flatMap(({ reading }) => reading.map(({ url }) => url)),
			},
		};
	},
});

/** Without content, the brief couldn't be made. */
export const finish = internalMutation({
	args: {
		id: v.id("morningBriefs"),
		attempt: v.number(),
		content: v.optional(briefContent),
	},
	handler: async (ctx, { id, attempt, content }) => {
		const row = await ctx.db.get("morningBriefs", id);
		if (row?.status !== "pending" || row.tries !== attempt) return;
		await ctx.db.patch(
			"morningBriefs",
			id,
			content
				? { status: "ready", content }
				: { status: "failed" },
		);
		if (!content && row.tries < MAX_TRIES) {
			await ctx.scheduler.runAfter(TRY_AGAIN_MS, internal.briefs.tryAgain, {
				id,
				attempt,
			});
		}
	},
});

export const tryAgain = internalMutation({
	args: { id: v.id("morningBriefs"), attempt: v.number() },
	handler: async (ctx, { id, attempt }) => {
		const row = await ctx.db.get("morningBriefs", id);
		if (row?.status !== "failed" || row.tries !== attempt) return;
		const tries = attempt + 1;
		await ctx.db.patch("morningBriefs", id, { status: "pending", tries });
		await begin(ctx, id, tries);
	},
});

/** One person's brief, for Mochi to pick up what they pressed. */
export const contentFor = internalQuery({
	args: { userId: v.id("users"), id: v.string() },
	handler: async (ctx, { userId, id }) => {
		const key = ctx.db.normalizeId("morningBriefs", id);
		const row = key && (await ctx.db.get("morningBriefs", key));
		return row?.userId === userId && row.mode === (await modeOf(ctx, userId))
			? (row.content ?? null)
			: null;
	},
});
