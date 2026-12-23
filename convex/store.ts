// Database access for the actions in auth.ts and dashboard.ts.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
	internalMutation,
	internalQuery,
	type MutationCtx,
	type QueryCtx,
} from "./_generated/server";

export type Mode = "sandbox" | "live";

/** Whether this person is on the real Tsenta or on the stand-in. */
export async function modeOf(ctx: QueryCtx, userId: Id<"users">): Promise<Mode> {
	return (await ctx.db.get("users", userId))?.mode ?? "sandbox";
}

export const mode = internalQuery({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => await modeOf(ctx, userId),
});

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const credentials = {
	accessTokenEncrypted: v.string(),
	refreshTokenEncrypted: v.string(),
	clientIdEncrypted: v.string(),
	accessTokenExpiresAt: v.number(),
};

export const createSignup = internalMutation({
	args: {
		email: v.string(),
		tsentaSignupId: v.string(),
		expiresInMs: v.number(),
	},
	handler: async (ctx, { email, tsentaSignupId, expiresInMs }) => {
		const id = await ctx.db.insert("signups", { email, tsentaSignupId });
		await ctx.scheduler.runAfter(expiresInMs, internal.store.deleteSignup, {
			id,
		});
		return id;
	},
});

export const getSignup = internalQuery({
	args: { id: v.id("signups") },
	handler: async (ctx, { id }) => await ctx.db.get("signups", id),
});

export const deleteSignup = internalMutation({
	args: { id: v.id("signups") },
	handler: async (ctx, { id }) => {
		if (await ctx.db.get("signups", id)) await ctx.db.delete("signups", id);
	},
});

export const getOrCreateUser = internalMutation({
	args: { email: v.string() },
	handler: async (ctx, { email }) => {
		const existing = await ctx.db
			.query("users")
			.withIndex("by_email", (q) => q.eq("email", email))
			.unique();
		return existing?._id ?? (await ctx.db.insert("users", { email }));
	},
});

/** Save the Tsenta credentials and open a browser session, in one transaction. */
export const connect = internalMutation({
	args: {
		signupId: v.id("signups"),
		userId: v.id("users"),
		tokenHash: v.string(),
		...credentials,
	},
	handler: async (ctx, { signupId, tokenHash, ...connection }) => {
		const { userId } = connection;
		const existing = await ctx.db
			.query("connections")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.unique();
		if (existing) {
			await ctx.db.replace("connections", existing._id, connection);
		} else {
			await ctx.db.insert("connections", connection);
		}

		// Everyone who signs in starts on the real Tsenta.
		await ctx.db.patch("users", userId, { mode: "live" });

		const sessionId = await ctx.db.insert("sessions", { userId, tokenHash });
		await ctx.scheduler.runAfter(SESSION_MS, internal.store.expireSession, {
			id: sessionId,
		});
		if (await ctx.db.get("signups", signupId)) {
			await ctx.db.delete("signups", signupId);
		}
	},
});

export const userForSession = internalQuery({
	args: { tokenHash: v.string() },
	handler: async (ctx, { tokenHash }) => {
		const session = await ctx.db
			.query("sessions")
			.withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
			.unique();
		return session?.userId ?? null;
	},
});

export const getConnection = internalQuery({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) =>
		await ctx.db
			.query("connections")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.unique(),
});

export const saveRefreshedTokens = internalMutation({
	args: {
		connectionId: v.id("connections"),
		accessTokenEncrypted: v.string(),
		refreshTokenEncrypted: v.string(),
		accessTokenExpiresAt: v.number(),
	},
	handler: async (ctx, { connectionId, ...tokens }) => {
		// The user may have signed out while the refresh was running.
		if (await ctx.db.get("connections", connectionId)) {
			await ctx.db.patch("connections", connectionId, tokens);
		}
	},
});

async function deleteConnection(ctx: MutationCtx, userId: Id<"users">) {
	const connection = await ctx.db
		.query("connections")
		.withIndex("by_user", (q) => q.eq("userId", userId))
		.unique();
	if (connection) await ctx.db.delete("connections", connection._id);
}

async function deleteSessions(ctx: MutationCtx, userId: Id<"users">) {
	const sessions = await ctx.db
		.query("sessions")
		.withIndex("by_user", (q) => q.eq("userId", userId))
		.take(500);
	for (const session of sessions) {
		await ctx.db.delete("sessions", session._id);
	}
}

/** Close one session. The last one to close takes the Tsenta tokens with it. */
export async function endSession(ctx: MutationCtx, id: Id<"sessions">) {
	const session = await ctx.db.get("sessions", id);
	if (!session) return;
	await ctx.db.delete("sessions", id);
	const another = await ctx.db
		.query("sessions")
		.withIndex("by_user", (q) => q.eq("userId", session.userId))
		.first();
	if (!another) await deleteConnection(ctx, session.userId);
}

export const expireSession = internalMutation({
	args: { id: v.id("sessions") },
	handler: async (ctx, { id }) => await endSession(ctx, id),
});

/**
 * Tsenta no longer accepts these credentials: forget them and sign the user out
 * everywhere. Skipped when a newer sign-in already replaced them.
 */
export const disconnect = internalMutation({
	args: {
		connectionId: v.id("connections"),
		refreshTokenEncrypted: v.string(),
	},
	handler: async (ctx, { connectionId, refreshTokenEncrypted }) => {
		const connection = await ctx.db.get("connections", connectionId);
		if (connection?.refreshTokenEncrypted !== refreshTokenEncrypted) return;
		await deleteSessions(ctx, connection.userId);
		await ctx.db.delete("connections", connection._id);
	},
});

/** Signed in here with no Tsenta account behind it: only signing in again helps. */
export const signOutUnconnected = internalMutation({
	args: { userId: v.id("users") },
	handler: async (ctx, { userId }) => {
		const connection = await ctx.db
			.query("connections")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.unique();
		// They may have just signed in again.
		if (!connection) await deleteSessions(ctx, userId);
	},
});
