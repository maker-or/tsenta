// Jobs the person passed on. They stay away from Top Matches and Mochi's searches.
import { v } from "convex/values";
import { internalQuery, mutation } from "./_generated/server";
import { findSession } from "./auth";
import { appError } from "./lib/errors";

const MAX_ID = 200;

/** Passes on a job, or takes that back. */
export const set = mutation({
	args: { sessionToken: v.string(), jobId: v.string(), passed: v.boolean() },
	handler: async (ctx, { sessionToken, jobId, passed }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) throw appError("signed_out", "Sign in to continue.");
		if (!jobId || jobId.length > MAX_ID) return;
		const { userId } = session;
		const pass = await ctx.db
			.query("passes")
			.withIndex("by_user_job", (q) =>
				q.eq("userId", userId).eq("jobId", jobId),
			)
			.unique();
		if (passed && !pass) await ctx.db.insert("passes", { userId, jobId });
		if (!passed && pass) await ctx.db.delete("passes", pass._id);
	},
});

/** The newest are enough: postings are gone from the matches within weeks. */
export const jobIds = internalQuery({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => {
		const passes = await ctx.db
			.query("passes")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.order("desc")
			.take(300);
		return passes.map(({ jobId }) => jobId);
	},
});
