// Live reads from Tsenta for the dashboard. Nothing here is stored in Convex.
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";
import { requireUser } from "./auth";
import {
	emptyJobsMessage,
	parseJobs,
	plainText,
	unexpected,
} from "./lib/jobs";
import { asLabel, asNumber, asRecord, asRecords, asString } from "./lib/parse";
import { tsentaFor } from "./lib/tsenta";

/** One part of the dashboard. A part that fails doesn't take the others down. */
export type Section<T> = { ok: true; data: T } | { ok: false; message: string };

async function section<T>(load: () => Promise<T>): Promise<Section<T>> {
	try {
		return { ok: true, data: await load() };
	} catch (error) {
		if (error instanceof ConvexError) {
			const { code, message } = error.data as { code: string; message: string };
			if (code === "reconnect") throw error;
			return { ok: false, message };
		}
		console.error(error);
		return { ok: false, message: "This didn’t load. Try again." };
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

export const load = action({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }) => {
		const callTool = await tsentaFor(ctx, await requireUser(ctx, sessionToken));

		const jobs = section(async () => {
			const result = await callTool("get-job-recommendations", { limit: 20 });
			return {
				items: parseJobs(result),
				emptyMessage: emptyJobsMessage(result) ?? "No new matches this week.",
			};
		});

		const balance = section(async () => {
			const result = await callTool("get-application-balance");
			const total =
				asNumber(result.total) ?? asNumber(asRecord(result.total)?.remaining);
			if (total === null) throw unexpected("get-application-balance", result);
			return total;
		});

		const applications = section(async () => {
			const result = await callTool("list-applications", { limit: 5 });
			const rows = result.applications ?? result.items ?? result.rows;
			if (!Array.isArray(rows)) throw unexpected("list-applications", result);
			return asRecords(rows)
				.map((row) => ({
					id: asString(row.applicationId),
					title: asString(row.jobTitle) ?? asString(row.title),
					companyName: asString(row.companyName) ?? asString(row.company),
					status: asString(row.statusLabel) ?? asLabel(row.status),
				}))
				.filter((row) => row.id !== null);
		});

		// The tracker holds what Tsenta sent plus what the user added, with each
		// outcome. One read covers 6 months, so a year takes two.
		const months = section(async () => {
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
					total.applications +=
						responses + count("APPLIED") + count("GHOSTED");
				}
			}
			return [...totals.values()];
		});

		const [jobsResult, balanceResult, applicationsResult, monthsResult] =
			await Promise.all([jobs, balance, applications, months]);
		return {
			jobs: jobsResult,
			balance: balanceResult,
			applications: applicationsResult,
			months: monthsResult,
		};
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
