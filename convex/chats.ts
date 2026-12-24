// The person's past chats, for the menu in the chat. Only a title and an address:
// what was said stays in eve, which checks whose chat it is before opening one.
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { findSession } from "./auth";
import { appError } from "./lib/errors";
import { mochiAgent } from "./schema";
import { modeOf } from "./store";

const SHOWN = 30;
const MAX_TITLE = 80;
const MAX_ID = 200;

/** Newest first, and only the ones from the mode the person is in. */
export const list = query({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) return [];
		const mode = await modeOf(ctx, session.userId);
		const chats = await ctx.db
			.query("chats")
			.withIndex("by_user_used", (q) => q.eq("userId", session.userId))
			.order("desc")
			.filter((q) =>
				mode === "live"
					? q.eq(q.field("mode"), "live")
					: q.neq(q.field("mode"), "live"),
			)
			.take(SHOWN);
		return chats.map(({ chatId, title, agent }) => ({ chatId, title, agent }));
	},
});

/** Adds a chat, or moves it up once the person has said something new in it. */
export const save = mutation({
	args: {
		sessionToken: v.string(),
		chatId: v.string(),
		title: v.string(),
		/** How many messages the person has sent. Only reading adds none. */
		sent: v.number(),
		agent: v.optional(mochiAgent),
	},
	handler: async (ctx, { sessionToken, chatId, title, sent, agent }) => {
		const session = await findSession(ctx, sessionToken);
		if (!session) throw appError("signed_out", "Sign in to continue.");
		if (!chatId || chatId.length > MAX_ID) return;
		const { userId } = session;
		const chat = await ctx.db
			.query("chats")
			.withIndex("by_user_chat", (q) =>
				q.eq("userId", userId).eq("chatId", chatId),
			)
			.unique();
		if (!chat) {
			await ctx.db.insert("chats", {
				userId,
				chatId,
				agent,
				mode: await modeOf(ctx, userId),
				title: title.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE),
				sent,
				usedAt: Date.now(),
			});
		} else if (sent > chat.sent) {
			await ctx.db.patch("chats", chat._id, { sent, usedAt: Date.now() });
		}
	},
});
