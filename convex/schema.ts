import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { briefContent } from "./lib/brief";

/** Where a person's Tsenta calls go: "sandbox" is our stand-in (sandbox.ts), "live"
 * is the real Tsenta. */
/** The same names as MOCHI_AGENTS in src/lib/mochi-agents.ts. */
export const mochiAgent = v.union(
	v.literal("general"),
	v.literal("interviews"),
	v.literal("connections"),
);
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
	/** Write this resume again, with what they asked for. */
	v.literal("redo"),
	/** Use their own resume, not the tailored one. */
	v.literal("original"),
);

/** Why a job can never be applied to. */
export const deadEnd = v.union(v.literal("closed"), v.literal("unsupported"));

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
	/** When each person's next brief is due: 8 AM where they are. */
	briefSchedules: defineTable({
		userId: v.id("users"),
		zone: v.string(),
		nextAt: v.number(),
		// Left on older rows. The person's own mode counts.
		mode: v.optional(tsentaMode),
	})
		.index("by_user", ["userId"])
		.index("by_next", ["nextAt"]),

	/** One a day for each person. */
	morningBriefs: defineTable({
		userId: v.id("users"),
		day: v.string(),
		mode: tsentaMode,
		status: v.union(
			v.literal("pending"),
			v.literal("ready"),
			v.literal("failed"),
		),
		/** Goes up when a failed one is made again, so a late reply is ignored. */
		tries: v.number(),
		content: v.optional(briefContent),
	}).index("by_day", ["userId", "day"]),

	users: defineTable({
		email: v.string(),
		/** Signing in sets it to live. Missing for who signed in before there was a
		 * choice: they stay on the stand-in. Read it with modeOf (store.ts). */
		mode: v.optional(tsentaMode),
		// Tsenta starts every profile on a guess about work authorization. This says
		// where the person has answered it themselves. The answer stays in Tsenta.
		authorizationAnsweredIn: v.optional(tsentaMode),
		/** When the person dismissed or finished the product walkthrough. */
		tourSeenAt: v.optional(v.number()),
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
		/** Set when Tsenta refused for good, so the app still knows after a reload. */
		reason: v.optional(deadEnd),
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

	// Past chats, for the menu in the chat. The title is how the first message began.
	chats: defineTable({
		userId: v.id("users"),
		/** eve's session id. */
		chatId: v.string(),
		title: v.string(),
		/** Which Mochi it is with. Missing means the general one. */
		agent: v.optional(mochiAgent),
		/** What it is about only exists there. Missing means sandbox. */
		mode: v.optional(tsentaMode),
		sent: v.number(),
		usedAt: v.number(),
	})
		.index("by_user_chat", ["userId", "chatId"])
		.index("by_user_used", ["userId", "usedAt"]),

	// Jobs they pressed Pass on, so those aren't suggested again.
	passes: defineTable({ userId: v.id("users"), jobId: v.string() })
		.index("by_user", ["userId"])
		.index("by_user_job", ["userId", "jobId"]),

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
		/** Who they looked up, and how much of the day's allowance that used. */
		network: v.optional(
			v.object({
				day: v.string(),
				used: v.number(),
				companies: v.array(v.string()),
				checked: v.array(v.string()),
				drafts: v.array(v.string()),
			}),
		),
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
