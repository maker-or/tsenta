// Sign-in is Tsenta's own emailed 6-digit code: passing it proves who the person
// is and connects their Tsenta account in the same step.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
	type ActionCtx,
	action,
	mutation,
	type QueryCtx,
	query,
} from "./_generated/server";
import { randomToken, sha256 } from "./lib/crypto";
import { appError } from "./lib/errors";
import { encryptCredentials, startSignup, verifySignup } from "./lib/tsenta";
import { tsentaMode } from "./schema";
import { endSession, modeOf } from "./store";

export async function requireUser(
	ctx: ActionCtx,
	sessionToken: string,
): Promise<Id<"users">> {
	const userId: Id<"users"> | null = await ctx.runQuery(
		internal.store.userForSession,
		{ tokenHash: await sha256(sessionToken) },
	);
	if (!userId) throw appError("signed_out", "Sign in to continue.");
	return userId;
}

export async function findSession(ctx: QueryCtx, sessionToken: string) {
	const tokenHash = await sha256(sessionToken);
	return await ctx.db
		.query("sessions")
		.withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
		.unique();
}

export const sendCode = action({
	args: { email: v.string() },
	handler: async (
		ctx,
		args,
	): Promise<{ signupId: Id<"signups">; sentTo: string }> => {
		const email = args.email.trim().toLowerCase();
		if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			throw appError("tsenta", "Enter a valid email address.");
		}
		const started = await startSignup(email);
		const signupId: Id<"signups"> = await ctx.runMutation(
			internal.store.createSignup,
			{
				email,
				tsentaSignupId: started.signupId,
				expiresInMs: started.expiresInMs,
			},
		);
		return { signupId, sentTo: started.sentTo };
	},
});

export const verifyCode = action({
	args: { signupId: v.id("signups"), code: v.string() },
	handler: async (ctx, { signupId, code }): Promise<string> => {
		const signup = await ctx.runQuery(internal.store.getSignup, {
			id: signupId,
		});
		if (!signup) {
			throw appError("code_expired", "That code expired. Send a new one.");
		}
		const tokens = await verifySignup(signup.tsentaSignupId, code);
		const userId = await ctx.runMutation(internal.store.getOrCreateUser, {
			email: signup.email,
		});
		const sessionToken = randomToken();
		await ctx.runMutation(internal.store.connect, {
			signupId,
			userId,
			tokenHash: await sha256(sessionToken),
			...(await encryptCredentials(userId, tokens)),
		});
		return sessionToken;
	},
});

/** The signed-in user, or null. Live: signing out elsewhere updates every tab. */
export const currentUser = query({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const session = await findSession(ctx, sessionToken);
		const user = session && (await ctx.db.get("users", session.userId));
		return user
			? {
					id: user._id,
					email: user.email,
					mode: await modeOf(ctx, user._id),
					tourSeen: user.tourSeenAt !== undefined,
				}
			: null;
	},
});

/** Marks the product walkthrough as seen so it won't auto-open again. */
export const markTourSeen = mutation({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) throw appError("signed_out", "Sign in to continue.");
		const user = await ctx.db.get("users", session.userId);
		if (user && user.tourSeenAt === undefined) {
			await ctx.db.patch("users", session.userId, { tourSeenAt: Date.now() });
		}
	},
});

/** Moves the person to the real Tsenta or to the stand-in, on all their devices. */
export const setMode = mutation({
	args: { sessionToken: v.string(), mode: tsentaMode },
	handler: async (ctx, { sessionToken, mode }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) throw appError("signed_out", "Sign in to continue.");
		await ctx.db.patch("users", session.userId, { mode });
	},
});

export const signOut = mutation({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const session = await findSession(ctx, sessionToken);
		if (session) await endSession(ctx, session._id);
	},
});
