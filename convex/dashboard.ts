// Live reads from Tsenta for the dashboard. Nothing here is stored in Convex.
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";
import { decidedJobIds } from "./applications";
import { requireUser } from "./auth";
import { appError } from "./lib/errors";
import {
	cantLoadJobs,
	couldSearch,
	emptyJobsMessage,
	needsResume,
	parseJobs,
	plainText,
	unexpected,
} from "./lib/jobs";
import { asNumber, asRecord, asRecords, asString } from "./lib/parse";
import { defaultResume } from "./lib/resume";
import { tsentaFor } from "./lib/tsenta";

/** One part of the dashboard. A part that fails doesn't take the others down. */
export type Section<T> = { ok: true; data: T } | {
			ok: false;
			message: string;
			/** Tsenta didn't answer. */
			unreachable: boolean;
	  };

async function section<T>(load: () => Promise<T>): Promise<Section<T>> {
	try {
		return { ok: true, data: await load() };
	} catch (error) {
		if (error instanceof ConvexError) {
			const { code, message } = error.data as { code: string; message: string };
			if (code === "reconnect") throw error;
			return { ok: false, message, unreachable: code === "unavailable" };
		}
		console.error(error);
		return {
			ok: false,
			message: "This didn’t load. Try again.",
			unreachable: false,
		};
	}
}

/** "2026-03", "2026-03-01" or an ISO date-time → "2026-03". */
function monthKey(value: unknown): string | null {
	return asString(value)?.match(/^\d{4}-\d{2}/)?.[0] ?? null;
}

function lastTwelveMonths(now: Date): string[] {
	return Array.from({ length: 12 }, (_, index) =>
		new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1))
			.toISOString()
			.slice(0, 7),
	);
}

// The tracker holds what Tsenta sent plus what the user added, with each
// outcome. One read covers 6 months, so a year takes two.
async function readMonths(callTool: Awaited<ReturnType<typeof tsentaFor>>) {
	const keys = lastTwelveMonths(new Date());
	const reads = await Promise.all([
		callTool("list-tracked-applications", {
			startDate: `${keys[0]}-01`,
			endDate: lastDayOf(keys[5]),
			countBy: "month",
			limit: 1,
		}),
		callTool("list-tracked-applications", {
			startDate: `${keys[6]}-01`,
			countBy: "month",
			limit: 1,
		}),
	]);
	const totals = new Map(
		keys.map((month) => [
			month,
			{ month, applications: 0, responses: 0, interviews: 0 },
		]),
	);
	for (const read of reads) {
		if (!Array.isArray(read.countsBy)) {
			throw unexpected("list-tracked-applications", read);
		}
		for (const row of asRecords(read.countsBy)) {
			const key = monthKey(row.period ?? row.month ?? row.key ?? row.start);
			if (!key) throw unexpected("list-tracked-applications month", row);
			const total = totals.get(key);
			if (!total) continue;
			const counts = asRecord(row.counts) ?? row;
			const count = (status: string) =>
				asNumber(counts[status]) ??
				asNumber(counts[status.toLowerCase()]) ??
				0;
			const interviews = count("INTERVIEWING") + count("OFFER");
			const responses = interviews + count("REJECTED");
			total.interviews += interviews;
			total.responses += responses;
			total.applications += responses + count("APPLIED") + count("GHOSTED");
		}
	}
	return [...totals.values()];
}

export const load = action({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const userId = await requireUser(ctx, sessionToken);
		const callTool = await tsentaFor(ctx, userId);

		// Only jobs they haven't decided on: not applied to, and not passed.
		const jobs = section(async () => {
			const decided = await decidedJobIds(ctx, userId, callTool);
			const result = await callTool("get-job-recommendations", {
				limit: 20,
				...(decided.length > 0 && { excludeJobIds: decided }),
			});
			// No jobs for this reason isn't the same as having none to show.
			if (cantLoadJobs(result)) {
				throw appError("tsenta", "Tsenta can’t load matches right now.");
			}
			const found = parseJobs(result);
			// Never rely on Tsenta alone for this.
			const items = found.filter((job) => !decided.includes(job.id));
			// Tsenta gives the same reason for no matches at all as for none but the
			// ones left out. So with nothing to show, it is asked without leaving any out.
			const allDecided =
				!items.length &&
				decided.length > 0 &&
				couldSearch(result) &&
				(found.length > 0 ||
					// Not knowing only changes the words, so it isn't an error.
					(await callTool("get-job-recommendations", { limit: 1 }).then(
						(all) => asRecords(all.jobs).length > 0,
						() => false,
					)));
			return {
				items,
				emptyMessage: emptyJobsMessage(result) ?? "No new matches this week.",
				needsResume: needsResume(result),
				/** There were matches, and they have decided on all of them. */
				allDecided,
			};
		});

		const balance = section(async () => {
			const result = await callTool("get-application-balance");
			const total =
				asNumber(result.total) ?? asNumber(asRecord(result.total)?.remaining);
			if (total === null) throw unexpected("get-application-balance", result);
			return total;
		});

		const months = section(() => readMonths(callTool));

		// What to call the person, from their default resume. The resume holds far
		// more than that, so only the first name leaves this function. A greeting
		// works without it, so a failure is no name rather than an error.
		const firstName = section(async () => {
			try {
				const resume = await defaultResume(callTool);
				return findString(resume, "firstName")?.slice(0, 40) ?? null;
			} catch {
				return null;
			}
		});

		const [jobsResult, balanceResult, monthsResult, firstNameResult] =
			await Promise.all([jobs, balance, months, firstName]);
		return {
			jobs: jobsResult,
			balance: balanceResult,
			months: monthsResult,
			firstName: firstNameResult,
		};
	},
});

/** Just the counts, after something was sent. */
export const months = action({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const userId = await requireUser(ctx, sessionToken);
		return await readMonths(await tsentaFor(ctx, userId));
	},
});

function lastDayOf(month: string): string {
	const [year, index] = month.split("-").map(Number);
	return new Date(Date.UTC(year, index, 0)).toISOString().slice(0, 10);
}

export const jobDescription = action({
	args: { sessionToken: v.string(), jobId: v.string() },
	handler: async (ctx, { sessionToken, jobId }): Promise<string | null> => {
		const callTool = await tsentaFor(ctx, await requireUser(ctx, sessionToken));
		const result = await callTool("get-job-details", { jobId });
		const job = asRecord(result.job) ?? result;
		const description = asString(job.description);
		return description && plainText(description);
	},
});

/** The first `key` holding text, nearest the top. */
function findString(root: unknown, key: string): string | null {
	let level: unknown[] = [root];
	for (let depth = 0; depth < 5 && level.length > 0; depth++) {
		const records = level.map(asRecord).filter((item) => item !== null);
		for (const record of records) {
			const text = asString(record[key]);
			if (text) return text;
		}
		level = records.flatMap((record) => Object.values(record));
	}
	return null;
}
