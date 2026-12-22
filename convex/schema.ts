import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
	users: defineTable({ email: v.string() }).index("by_email", ["email"]),

	// A Tsenta code that was emailed and not used yet. Deleted on use or expiry.
	signups: defineTable({ email: v.string(), tsentaSignupId: v.string() }),

	// Browser sessions. Only the SHA-256 of the token is stored. A row is deleted
	// when it expires, so a row that exists is a valid session.
	sessions: defineTable({ userId: v.id("users"), tokenHash: v.string() })
		.index("by_token_hash", ["tokenHash"])
		.index("by_user", ["userId"]),

	// Tsenta credentials, one row per user. The three *Encrypted fields hold
	// AES-256-GCM ciphertext from lib/crypto.ts, never plain text.
	connections: defineTable({
		userId: v.id("users"),
		accessTokenEncrypted: v.string(),
		refreshTokenEncrypted: v.string(),
		clientIdEncrypted: v.string(),
		accessTokenExpiresAt: v.number(),
	}).index("by_user", ["userId"]),
});
