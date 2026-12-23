// What the chat agent (agent/) may do for a user. The agent server proves itself
// with AGENT_SECRET, so Tsenta tokens stay in Convex. Everything here only reads.
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, action, env } from "./_generated/server";
import {
	type Application,
	decidedJobIds,
	isLive,
	readApplications,
} from "./applications";
import { requireUser } from "./auth";
import { sha256 } from "./lib/crypto";
import { appError } from "./lib/errors";
import {
	couldSearch,
	emptyJobsMessage,
	needsResume,
	parseJob,
	parseJobs,
	plainText,
	unexpected,
} from "./lib/jobs";
import { asLabel, asNumber, asRecord, asRecords, asString } from "./lib/parse";
import { tsentaFor } from "./lib/tsenta";

const MAX_DESCRIPTION = 12_000;
type CallTool = Awaited<ReturnType<typeof tsentaFor>>;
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

/** One line that says whose number it is, so nobody mistakes one for the other. */
function payOf(raw: Record<string, unknown>) {
	const [min, max] = [asNumber(raw.salaryMin), asNumber(raw.salaryMax)];
	const amounts = [min, max].filter((amount) => amount !== null);
	if (amounts.length) {
		const range = [...new Set(amounts)]
			.map((amount) => amount.toLocaleString("en-US"))
			.join(" to ");
		const currency = asString(raw.salaryCurrency) ?? "currency not given";
		return `The employer lists ${range} (${currency}). This is not an estimate.`;
	}
	const estimate = asString(asRecord(raw.payEstimate)?.label);
	return estimate
		? `The employer lists no pay. Tsenta estimates ${estimate}.`
		: null;
}

/** Pay and requirements, which only the agent uses. Unknown stays null. */
function jobFacts(raw: Record<string, unknown>) {
	return {
		pay: payOf(raw),
		yearsOfExperienceMin: asNumber(raw.yearsOfExperienceMin),
		sponsorship: asLabel(raw.sponsorship),
		skills: Array.isArray(raw.skillTags)
			? raw.skillTags.map(asString).filter((skill) => skill !== null)
			: [],
		datePosted: asString(raw.datePosted),
	};
}

const NEVER = {
	closed: "Not sent: the job is closed. Applying again can't work.",
	unsupported:
		"Not sent: Tsenta doesn't support this employer's site. Applying again can't work.",
};

/** Where an application is, and which button moves it, in words for the agent. */
function progressOf({ stage, never, why }: Application) {
	switch (stage) {
		case "tailoring":
			return "The resume is being tailored. Nothing to do yet. They can press Stop applying.";
		case "resume":
			return "Waiting for them: the tailored resume is ready. They press Open or Continue, then Approve resume. There they can also ask for changes, use their own resume, or skip the job.";
		case "filling":
			return "The form is being filled in. Nothing to do yet.";
		case "form":
			return "Waiting for them: the form is filled in. They answer what is left, then press Send in the chat, or Apply on the dashboard.";
		case "sending":
			return "Being sent now. It can't be stopped.";
		case "sent":
			return "Sent. They have applied, and can't apply to it again.";
		case "skipped":
			return "Not sent: they skipped it. They can apply again.";
		case "failed":
			return never
				? NEVER[never]
				: `Not sent${why ? `: ${why}` : "."} They can apply again.`;
		default:
			return "In progress on Tsenta, where they carry on with it.";
	}
}

/** What happened with one job. Null when they never applied. */
async function applicationFor(
	ctx: ActionCtx,
	userId: Id<"users">,
	callTool: CallTool,
	jobId: string,
): Promise<string | null> {
	const { applications, refused } = await readApplications(
		ctx,
		userId,
		callTool,
	);
	const own = applications.filter((row) => row.jobId === jobId);
	const latest = own.find(isLive) ?? own.at(0);
	const reason = refused.find((item) => item.jobId === jobId)?.reason;
	if (reason && !(latest && isLive(latest))) return NEVER[reason];
	return latest ? progressOf(latest) : null;
}

/** Jobs still open to this person: ones they applied to or passed on are left out. */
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
		const decided = await decidedJobIds(ctx, userId, callTool);
		const result = await callTool("get-job-recommendations", {
			...filters,
			...(decided.length > 0 && { excludeJobIds: decided }),
		});
		const facts = new Map(
			asRecords(result.jobs).map((raw) => [asString(raw.id), jobFacts(raw)]),
		);
		const jobs = parseJobs(result)
			// Never rely on Tsenta alone for this.
			.filter((job) => !decided.includes(job.id))
			.map((job) => ({ ...job, ...facts.get(job.id) }));
		return {
			jobs,
			hasMore: result.hasMore === true,
			emptyMessage: jobs.length
				? null
				: decided.length > 0 && couldSearch(result)
					? "Nothing new for this search. Jobs they applied to or passed on are left out."
					: emptyJobsMessage(result),
			/** The app then shows the steps for adding one. */
			needsResume: needsResume(result),
		};
	},
});

export const getJob = action({
	args: { ...caller, jobId: v.string() },
	handler: async (ctx, { jobId, ...args }) => {
		const callTool = await tsentaForAgent(ctx, args);
		const [result, application] = await Promise.all([
			callTool("get-job-details", { jobId }),
			applicationFor(ctx, args.userId, callTool, jobId),
		]);
		const raw = asRecord(result.job) ?? result;
		const job = parseJob(raw);
		if (!job) throw unexpected("get-job-details", raw);
		const description = asString(raw.description);
		return {
			...job,
			...jobFacts(raw),
			application,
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

/** How many postings to ask Tsenta for at the same time. */
const AT_ONCE = 5;

export const listApplications = action({
	args: { ...caller, query: v.optional(v.string()), limit: v.number() },
	handler: async (ctx, { secret, userId, query, limit }) => {
		const callTool = await tsentaForAgent(ctx, { secret, userId });
		const { applications, refused } = await readApplications(
			ctx,
			userId,
			callTool,
		);
		const wanted = query?.trim().toLowerCase();
		const matches = (row: {
			title: string | null;
			companyName: string | null;
		}) =>
			!wanted ||
			`${row.title ?? ""} ${row.companyName ?? ""}`
				.toLowerCase()
				.includes(wanted);

		// One job tried twice is one job: only the latest try counts.
		const latest = new Map<string, Application>();
		for (const row of applications) {
			const key = row.jobId ?? row.id;
			const known = latest.get(key);
			if (!known || (!isLive(known) && isLive(row))) latest.set(key, row);
		}
		// Refused before there was an application, so Tsenta doesn't list them. An
		// earlier try at the same job is the same job, and says what it is called.
		const neverStarted = refused.flatMap(({ jobId, reason }) => {
			const row = latest.get(jobId);
			if (row && isLive(row)) return [];
			latest.delete(jobId);
			return [
				{
					jobId,
					title: row?.title ?? null,
					companyName: row?.companyName ?? null,
					status: NEVER[reason],
				},
			];
		});
		// Names are only needed to search by, and for the few that are shown.
		const named = wanted ? neverStarted : neverStarted.slice(0, limit);
		for (let at = 0; at < named.length; at += AT_ONCE) {
			await Promise.all(
				named.slice(at, at + AT_ONCE).map(async (row) => {
					if (row.title && row.companyName) return;
					try {
						const result = await callTool("get-job-details", {
							jobId: row.jobId,
						});
						const job = parseJob(asRecord(result.job) ?? result);
						row.title ??= job?.title ?? null;
						row.companyName ??= job?.companyName ?? null;
					} catch {
						// The posting is gone. It still counts, without its name.
					}
				}),
			);
		}
		const rows = [...latest.values()].filter(matches);
		const group = (stages: Application["stage"][]) => {
			const all = rows.filter(({ stage }) => stages.includes(stage));
			return {
				total: all.length,
				newest: all.slice(0, limit).map((row) => ({
					jobId: row.jobId,
					title: row.title,
					companyName: row.companyName,
					status: progressOf(row),
				})),
			};
		};
		const notSent = group(["failed", "skipped"]);
		const extra = neverStarted.filter(matches);
		return {
			sent: group(["sent"]),
			waitingForThem: group(["resume", "form"]),
			underway: group(["tailoring", "filling", "sending", "other"]),
			notSent: {
				total: notSent.total + extra.length,
				newest: [...extra, ...notSent.newest].slice(0, limit),
			},
		};
	},
});
