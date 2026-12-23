import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const tsentaMode = v.union(v.literal("sandbox"), v.literal("live"));

export const approvalKind = v.union(
	/** Start an application: tailor the resume. Uses one application. */
	v.literal("apply"),
	/** This tailored resume is fine. */
	v.literal("resume"),
	/** Send this filled form to the employer. */
	v.literal("submit"),
	/** Don't send it. */
	v.literal("stop"),
);

export const applyPreferences = v.object({
	reviewBeforeSubmit: v.optional(v.boolean()),
	autoApproveResume: v.optional(v.boolean()),
});

export const sandboxStatus = v.union(
	v.literal("OPTIMIZING_RESUME"),
	v.literal("PENDING_RESUME_REVIEW"),
	v.literal("READY"),
	v.literal("RUNNING"),
	v.literal("PENDING_SUBMIT_REVIEW"),
	v.literal("COMPLETED"),
	v.literal("FAILED"),
	v.literal("SKIPPED"),
);

const fields = v.record(v.string(), v.any());

export default defineSchema({
	users: defineTable({
		email: v.string(),
		// Tsenta starts every profile on a guess about work authorization. This says
		// where the person has answered it themselves. The answer stays in Tsenta.
		authorizationAnsweredIn: v.optional(tsentaMode),
	}).index("by_email", ["email"]),

	// Every yes the person gave by pressing a button, for one exact thing. Nothing
	// acts for them without one (runApproved in lib/tsenta.ts), and each works once.
	approvals: defineTable({
		userId: v.id("users"),
		mode: tsentaMode,
		kind: approvalKind,
		/** The job for "apply", the application for the rest. */
		target: v.string(),
		/** A fingerprint of what was on their screen. Never the content itself. */
		seen: v.optional(v.string()),
		state: v.union(
			v.literal("given"),
			v.literal("used"),
			v.literal("done"),
			v.literal("failed"),
			// No answer came back, so it may or may not have happened.
			v.literal("unknown"),
		),
		applicationId: v.optional(v.string()),
		/** Whether Tsenta will stop at the filled form before sending. */
		pausesOnForm: v.optional(v.boolean()),
		/** Their own Tsenta settings, from before applying had to change them. */
		preferencesBefore: v.optional(applyPreferences),
	})
		.index("by_target", ["userId", "mode", "kind", "target"])
		.index("by_user", ["userId", "mode"]),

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

	// The Tsenta stand-in (sandbox.ts). Made-up people and applications only: the
	// app never reads these tables itself, it calls the stand-in like Tsenta.
	sandboxAccounts: defineTable({
		userId: v.id("users"),
		remaining: v.number(),
		personalInformation: fields,
		workAuthorization: fields,
		workPreferences: fields,
		backgroundCheck: fields,
		additionalInfo: v.union(v.string(), v.null()),
		applyPreferences: fields,
	}).index("by_user", ["userId"]),

	sandboxApplications: defineTable({
		userId: v.id("users"),
		jobId: v.string(),
		status: sandboxStatus,
		// Goes up on every move, so a planned move can tell it is out of date.
		step: v.number(),
		redos: v.number(),
		tailored: v.boolean(),
		autoApprove: v.boolean(),
		reviewBeforeSubmit: v.boolean(),
		formApproved: v.boolean(),
		// The profile as it was when the person applied.
		form: v.object({
			personalInformation: fields,
			authorization: v.optional(fields),
		}),
		edits: v.record(
			v.string(),
			v.union(v.string(), v.array(v.string()), v.boolean()),
		),
		sentAt: v.optional(v.number()),
	}).index("by_user", ["userId"]),
});
