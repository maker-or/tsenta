// Reads Tsenta job postings. Shared by the dashboard and the chat agent.
import {
	asLabel,
	asNumber,
	asRecord,
	asRecords,
	asString,
	asWebUrl,
} from "./parse";

type Raw = Record<string, unknown>;

export function unexpected(tool: string, value: unknown): Error {
	// Field names only: values can hold personal data.
	const keys = Object.keys(asRecord(value) ?? {}).join(", ");
	return new Error(`Unexpected ${tool} result. Fields: ${keys}`);
}

function placeNames(value: unknown): string | null {
	if (!Array.isArray(value)) return asString(value);
	const names = value
		.map((place) => {
			const record = asRecord(place);
			if (!record) return asString(place);
			return (
				asString(record.label) ??
				asString(record.name) ??
				([record.city, record.state, record.country]
					.map(asString)
					.filter(Boolean)
					.join(", ") ||
					null)
			);
		})
		.filter((name) => name !== null);
	if (!names.length) return null;
	return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
}

export function parseJob(raw: Raw) {
	const id = asString(raw.id);
	const title = asString(raw.title);
	const companyName = asString(raw.companyName);
	if (!id || !title || !companyName) return null;
	const company = asRecord(raw.company);
	return {
		id,
		title,
		companyName,
		matchScore: asNumber(raw.matchScore),
		location: placeNames(raw.locations),
		companyType: asLabel(company?.type ?? company?.companyType),
		companySize: asLabel(company?.size ?? company?.companySize),
		employmentType: asLabel(raw.employmentType),
		level: asLabel(raw.seniorityLevel) ?? asLabel(raw.jobType),
		workplaceType: asLabel(raw.workplaceType),
		url: asWebUrl(raw.url),
	};
}

/** Why Tsenta found nothing, when it is not about which jobs there are. */
const CANNOT_SEARCH = ["NO_PROFILE", "TEMPORARILY_UNAVAILABLE"];

/** Whether there were jobs to look through at all. */
export const couldSearch = (result: Raw) =>
	!CANNOT_SEARCH.includes(asString(result.zeroResultReason) ?? "");

/** Tsenta answered, but only that it can't look right now. */
export const cantLoadJobs = (result: Raw) =>
	asString(result.zeroResultReason) === "TEMPORARILY_UNAVAILABLE";

export const needsResume = (result: Raw) =>
	asString(result.zeroResultReason) === "NO_PROFILE";

const EMPTY_REASONS: Record<string, string> = {
	NO_PROFILE: "Add your resume on Tsenta to get matches.",
	NO_MATCHING_JOBS: "No jobs match your profile this week.",
	FILTERS_NARROW: "Your Tsenta filters hide every job this week.",
	TEMPORARILY_UNAVAILABLE: "Tsenta can’t load matches right now. Try again.",
};

/** Why Tsenta returned no jobs, in words for the user. */
export function emptyJobsMessage(result: Raw): string | null {
	const reason = asString(result.zeroResultReason);
	return (reason && EMPTY_REASONS[reason]) || null;
}

export function parseJobs(result: Raw) {
	if (!Array.isArray(result.jobs)) {
		throw unexpected("get-job-recommendations", result);
	}
	const items = asRecords(result.jobs)
		.map(parseJob)
		.filter((job) => job !== null);
	if (result.jobs.length && !items.length) {
		throw unexpected("get-job-recommendations job", result.jobs[0]);
	}
	return items;
}

/** Employers write descriptions in HTML, Markdown or plain text. Show text. */
export function plainText(value: string): string {
	return value
		.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
		.replace(/<li[^>]*>/gi, "\n• ")
		.replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol)>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(/&nbsp;/g, " ")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&rsquo;/g, "’")
		.replace(/&amp;/g, "&")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}
