// What the chat agent (agent/) may do for a user. The agent server proves itself
// with AGENT_SECRET, so Tsenta tokens stay in Convex. Everything here only reads.
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, action, env } from "./_generated/server";
import { requireUser } from "./auth";
import { sha256 } from "./lib/crypto";
import { appError } from "./lib/errors";
import {
	emptyJobsMessage,
	parseJob,
	parseJobs,
	plainText,
	unexpected,
} from "./lib/jobs";
import { asLabel, asNumber, asRecord, asRecords, asString } from "./lib/parse";
import { tsentaFor } from "./lib/tsenta";

const MAX_DESCRIPTION = 12_000;

async function requireAgent(secret: string) {
	// Comparing hashes keeps the timing independent of the secret.
	if ((await sha256(secret)) !== (await sha256(env.AGENT_SECRET))) {
		throw appError("signed_out", "Not allowed.");
	}
}

async function tsentaForAgent(
	ctx: ActionCtx,
	args: { secret: string; userId: Id<"users"> },
) {
	await requireAgent(args.secret);
	return await tsentaFor(ctx, args.userId);
}

const caller = { secret: v.string(), userId: v.id("users") };

/** Whose session this is. Throws when the session has ended. */
export const identify = action({
	args: { secret: v.string(), sessionToken: v.string() },
	handler: async (ctx, { secret, sessionToken }): Promise<Id<"users">> => {
		await requireAgent(secret);
		return await requireUser(ctx, sessionToken);
	},
});

/** Pay and requirements, which only the agent uses. Unknown stays null. */
function jobFacts(raw: Record<string, unknown>) {
	const estimate = asRecord(raw.payEstimate);
	return {
		salaryMin: asNumber(raw.salaryMin),
		salaryMax: asNumber(raw.salaryMax),
		salaryCurrency: asString(raw.salaryCurrency),
		// Tsenta's guess when the employer lists no pay. Its label says so.
		payEstimate: asString(estimate?.label),
		yearsOfExperienceMin: asNumber(raw.yearsOfExperienceMin),
		sponsorship: asLabel(raw.sponsorship),
		skills: Array.isArray(raw.skillTags)
			? raw.skillTags.map(asString).filter((skill) => skill !== null)
			: [],
		datePosted: asString(raw.datePosted),
	};
}

export const findJobs = action({
	args: {
		...caller,
		search: v.optional(v.string()),
		datePosted: v.optional(v.string()),
		jobTypes: v.optional(v.array(v.string())),
		workplaceTypes: v.optional(v.array(v.string())),
		locations: v.optional(v.array(v.string())),
		limit: v.number(),
	},
	handler: async (ctx, { secret, userId, ...filters }) => {
		const callTool = await tsentaForAgent(ctx, { secret, userId });
		const result = await callTool("get-job-recommendations", filters);
		const facts = new Map(
			asRecords(result.jobs).map((raw) => [asString(raw.id), jobFacts(raw)]),
		);
		const jobs = parseJobs(result).map((job) => ({
			...job,
			...facts.get(job.id),
		}));
		return {
			jobs,
			hasMore: result.hasMore === true,
			emptyMessage: jobs.length ? null : emptyJobsMessage(result),
		};
	},
});

export const getJob = action({
	args: { ...caller, jobId: v.string() },
	handler: async (ctx, { jobId, ...args }) => {
		const callTool = await tsentaForAgent(ctx, args);
		const result = await callTool("get-job-details", { jobId });
		const raw = asRecord(result.job) ?? result;
		const job = parseJob(raw);
		if (!job) throw unexpected("get-job-details", raw);
		const description = asString(raw.description);
		return {
			...job,
			...jobFacts(raw),
			description: description
				? plainText(description).slice(0, MAX_DESCRIPTION)
				: null,
		};
	},
});

/** The resume summary Tsenta scores jobs against, to explain a match. */
export const getProfile = action({
	args: caller,
	handler: async (ctx, args) => {
		const callTool = await tsentaForAgent(ctx, args);
		const result = await callTool("get-matching-profile-summary");
		return {
			summary: asString(result.embeddingTextSkills),
			targetRoles: Array.isArray(result.targetRoles)
				? result.targetRoles.map(asString).filter((role) => role !== null)
				: [],
		};
	},
});

export const listApplications = action({
	args: {
		...caller,
		filter: v.optional(v.string()),
		query: v.optional(v.string()),
		limit: v.number(),
	},
	handler: async (ctx, { secret, userId, ...filters }) => {
		const callTool = await tsentaForAgent(ctx, { secret, userId });
		const result = await callTool("list-applications", filters);
		const rows = result.applications ?? result.items ?? result.rows;
		if (!Array.isArray(rows)) throw unexpected("list-applications", result);
		return {
			applications: asRecords(rows).map((row) => ({
				id: asString(row.applicationId),
				jobId: asString(row.listingId),
				title: asString(row.jobTitle) ?? asString(row.title),
				companyName: asString(row.companyName) ?? asString(row.company),
				status: asString(row.statusLabel) ?? asLabel(row.status),
				statusMessage: asString(row.statusMessage),
			})),
			counts: asRecord(result.counts),
		};
	},
});
