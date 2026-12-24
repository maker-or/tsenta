// The Tsenta tools the sandbox answers. Reads were checked against real replies in
// December 2026: profiles, preferences, balance, jobs, and applications that were
// sent, skipped or paused on a filled form. No real application was started for it,
// so these parts are still guesses from https://tsenta.com/agents.md:
//   - what apply-to-job answers, above all `waitsFor`
//   - what approve-, submit- and stop- answer
//   - `statusLabel` while tailoring, queued, sending, failed, or at the resume
//   - `kind` names for lists of several answers
//   - the `field` names in missingForApplication other than address and ZIP
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import {
	filledForm,
	JOBS,
	jobPosting,
	PERSONAL_INFORMATION,
	RESUME,
	RESUME_PROFILE_ID,
	type SandboxJob,
	tailoredResume,
} from "./data";
import {
	companyNamed,
	contactById,
	contactsAt,
	emailOf,
	HISTORY,
	historyRow,
	mailbox,
	NETWORK_LIMIT,
	PAST_JOBS,
} from "./network";

type Json = Record<string, unknown>;
type Account = Doc<"sandboxAccounts">;
type Application = Doc<"sandboxApplications">;
type Status = Application["status"];

export const FREE_APPLICATIONS = 25;
const MAX_REDOS = 3;
const DAY_MS = 86_400_000;

// Much shorter than the real waits, so a whole application takes under a minute.
export const TAILORING_MS = 6_000;
const STARTING_MS = 2_000;
const FILLING_MS = 5_000;

/** The tool ran and said no. Tsenta answers these with a 422. */
export class ToolRefused extends Error {}

const STATUS_LABELS: Record<Status, string> = {
	OPTIMIZING_RESUME: "tailoring your resume",
	PENDING_RESUME_REVIEW: "needs you: the resume waits for your review",
	READY: "queued",
	RUNNING: "sending",
	PENDING_SUBMIT_REVIEW:
		"needs you: the form is filled and waits for your review before it sends",
	COMPLETED: "sent",
	FAILED: "failed, not sent",
	SKIPPED: "skipped, not sent",
};

const BUCKETS: Record<string, Status[]> = {
	submitted: ["COMPLETED"],
	in_flight: ["OPTIMIZING_RESUME", "READY", "RUNNING"],
	needs: ["PENDING_RESUME_REVIEW", "PENDING_SUBMIT_REVIEW"],
	failed: ["FAILED"],
	skipped: ["SKIPPED"],
};

const ENDED: Status[] = ["COMPLETED", "FAILED", "SKIPPED"];
const canReapply = (status: Status) =>
	status === "FAILED" || status === "SKIPPED";

function jobFor(id: string): SandboxJob {
	const job = JOBS.find((item) => item.id === id);
	if (!job) throw new ToolRefused("Job not found.");
	return job;
}

/** Options the sandbox doesn't act on are refused, never quietly ignored. */
function notSimulated(input: Json, ...names: string[]) {
	const used = names.find((name) => input[name] !== undefined);
	if (used) throw new ToolRefused(`The sandbox doesn’t simulate \`${used}\`.`);
}

// ─── Account ────────────────────────────────────────────────────────────────

export function newAccount(userId: Id<"users">) {
	return {
		userId,
		remaining: FREE_APPLICATIONS,
		personalInformation: PERSONAL_INFORMATION,
		// Tsenta starts every new profile on this guess, so the app has to ask.
		workAuthorization: {
			US: { isAuthorizedToWork: true, needsSponsorship: false },
		},
		workPreferences: {},
		backgroundCheck: {},
		additionalInfo: null,
		applyPreferences: {
			optimizationMode: "AGGRESSIVE",
			autoApproveResume: true,
			reviewBeforeSubmit: false,
			resumeInstructions: null,
		},
	};
}

const REQUIRED_PERSONAL = [
	["firstName", "First name"],
	["lastName", "Last name"],
	["email", "Email"],
	["phone", "Phone"],
	["address", "Address"],
	["city", "City"],
	["state", "State"],
	["country", "Country"],
	["zipCode", "Zip Code"],
];
const REQUIRED_WORK = [
	["canWorkInPerson", "Can work in person"],
	["canRelocate", "Can relocate"],
	["canStartImmediately", "Can start immediately"],
	["hasTransportation", "Has transportation"],
	["hasAccommodations", "Needs accommodations"],
	["noticePeriodDays", "Notice period in days"],
	["expectedAnnualSalary", "Expected yearly salary"],
];
const REQUIRED_BACKGROUND = [
	["hasWorkedForCompanyBefore", "Has worked for the company before"],
	["hasGovernmentClearance", "Has a government clearance"],
	["hasGovernmentTies", "Has government ties"],
];

function missingFields(account: Account) {
	const missing = (
		group: string,
		section: string,
		values: Json,
		required: string[][],
	) =>
		required
			.filter(([name]) => values[name] == null || values[name] === "")
			.map(([name, label]) => ({ field: `${group}.${name}`, label, section }));
	return [
		...missing(
			"personalInformation",
			"personal",
			account.personalInformation,
			REQUIRED_PERSONAL,
		),
		...missing(
			"workPreferences",
			"preferences",
			account.workPreferences,
			REQUIRED_WORK,
		),
		...missing(
			"backgroundCheck",
			"background",
			account.backgroundCheck,
			REQUIRED_BACKGROUND,
		),
	];
}

function merge(current: Json, change: unknown): Json {
	return { ...current, ...(change as Json | undefined) };
}

function needsChange(input: Json) {
	const { resumeProfileId: _, countryCode: __, ...changes } = input;
	if (!Object.keys(changes).length) {
		throw new ToolRefused("At least one field is required.");
	}
	return changes;
}

// ─── Applications ───────────────────────────────────────────────────────────

async function applicationsOf(ctx: MutationCtx, account: Account) {
	return await ctx.db
		.query("sandboxApplications")
		.withIndex("by_user", (q) => q.eq("userId", account.userId))
		.order("desc")
		.take(500);
}

async function findApplication(ctx: MutationCtx, account: Account, id: string) {
	const key = ctx.db.normalizeId("sandboxApplications", id);
	const application = key && (await ctx.db.get("sandboxApplications", key));
	return application?.userId === account.userId ? application : null;
}

async function applicationFor(ctx: MutationCtx, account: Account, input: Json) {
	const id = String(input.applicationId);
	const application = await findApplication(ctx, account, id);
	if (!application) throw new ToolRefused("NOT_FOUND: Application not found.");
	return application;
}

/**
 * Move an application on. `step` goes up each time, and a scheduled move only
 * runs if the step it was planned for is still the current one.
 */
export async function moveTo(
	ctx: MutationCtx,
	application: Application,
	status: Status,
	next?: { status: Status; afterMs: number },
	changes: Partial<Application> = {},
) {
	const step = application.step + 1;
	await ctx.db.patch("sandboxApplications", application._id, {
		...changes,
		status,
		step,
	});
	if (next) {
		await ctx.scheduler.runAfter(next.afterMs, internal.sandbox.advance, {
			id: application._id,
			step,
			to: next.status,
		});
	}
}

const queue = (
	ctx: MutationCtx,
	application: Application,
	changes: Partial<Application> = {},
) =>
	moveTo(
		ctx,
		application,
		"READY",
		{ status: "RUNNING", afterMs: STARTING_MS },
		changes,
	);

export async function refund(ctx: MutationCtx, application: Application) {
	const account = await ctx.db
		.query("sandboxAccounts")
		.withIndex("by_user", (q) => q.eq("userId", application.userId))
		.unique();
	if (account) {
		await ctx.db.patch("sandboxAccounts", account._id, {
			remaining: account.remaining + 1,
		});
	}
}

/** What a scheduled move does when its time comes. */
export async function arrive(
	ctx: MutationCtx,
	application: Application,
	status: Status,
) {
	const job = jobFor(application.jobId);
	if (status === "PENDING_RESUME_REVIEW" && application.autoApprove) {
		return await queue(ctx, application);
	}
	if (status !== "RUNNING") {
		if (status === "FAILED") await refund(ctx, application);
		return await moveTo(ctx, application, status, undefined, {
			...(status === "COMPLETED" && { sentAt: Date.now() }),
		});
	}
	const unanswered = formOf(application, job).some(isUnanswered);
	const pauses =
		job.scenario !== "no_pause" &&
		!application.formApproved &&
		(application.reviewBeforeSubmit || unanswered);
	await moveTo(ctx, application, "RUNNING", {
		status: pauses
			? "PENDING_SUBMIT_REVIEW"
			: job.scenario === "fails"
				? "FAILED"
				: "COMPLETED",
		afterMs: FILLING_MS,
	});
}

function formOf(application: Application, job: SandboxJob) {
	const { form, edits } = application;
	return filledForm(job, form.personalInformation, form.authorization).map(
		(field) =>
			field.fieldId in edits
				? { ...field, value: edits[field.fieldId] }
				: field,
	);
}

function isUnanswered(field: { required: boolean; value: unknown }) {
	const { required, value } = field;
	return (
		required &&
		(value === null ||
			value === "" ||
			value === false ||
			(Array.isArray(value) && !value.length))
	);
}

const unansweredIn = (application: Application, job: SandboxJob) =>
	formOf(application, job)
		.filter(isUnanswered)
		.map(({ fieldId, label, kind }) => ({ fieldId, label, kind }));

function failureOf(application: Application) {
	if (application.status === "FAILED") {
		return {
			title: "The employer’s form didn’t accept the application",
			description:
				"Their site returned an error on the last step. Your application was given back. You can apply again.",
		};
	}
	if (application.status === "SKIPPED") {
		return {
			title: "You skipped this application",
			description: "Nothing was sent, and your application was given back.",
		};
	}
	return null;
}

const NEXT_TOOL: Partial<Record<Status, string>> = {
	PENDING_RESUME_REVIEW: "approve-application",
	PENDING_SUBMIT_REVIEW: "submit-application-review",
};

function applicationRow(application: Application) {
	const job = jobFor(application.jobId);
	const { status } = application;
	const missing =
		status === "PENDING_SUBMIT_REVIEW" ? unansweredIn(application, job) : null;
	return {
		applicationId: application._id,
		listingId: job.id,
		jobId: `run-${application._id}`,
		jobTitle: job.title,
		companyName: job.companyName,
		url: `https://jobs.example.com/${job.id}`,
		status,
		statusLabel: STATUS_LABELS[status],
		source: "auto_apply",
		coverLetter: null,
		coverLetterMode: "off",
		errorCode: null,
		statusMessage: null,
		canReapply: false,
		createdAt: new Date(application._creationTime).toISOString(),
		sentAt: application.sentAt
			? new Date(application.sentAt).toISOString()
			: null,
		...(canReapply(status) && {
			statusMessage: failureOf(application),
			canReapply: true,
		}),
		...(missing && {
			missingRequired: missing.map(({ fieldId, label }) => ({
				fieldId,
				label,
			})),
			readyToSend: !missing.length,
			reviewNeeds: {
				labels: missing.map(({ label }) => label),
				missing: missing.length,
				onlyNeedsOk: !missing.length,
			},
		}),
	};
}

async function applyToOne(
	ctx: MutationCtx,
	account: Account,
	job: SandboxJob,
	input: Json,
) {
	const refuse = (message: string, extra: Json = {}) => ({
		success: false,
		jobId: job.id,
		companyName: job.companyName,
		message,
		...extra,
	});
	const missing = missingFields(account);
	if (missing.length) {
		return refuse(
			`profile is missing: ${missing.map((field) => field.label).join(", ")}`,
			{ missingFields: missing, profileUrl: "https://profile.example.com" },
		);
	}
	if (account.remaining < 1) {
		return refuse(
			"out of applications: this account has none left. Call get-application-balance for the balance and when the monthly allowance resets",
		);
	}
	if (job.scenario === "closed") {
		return refuse("This posting is closed.");
	}
	if (job.scenario === "unsupported") {
		return refuse("Tsenta does not support this application system yet.");
	}
	const earlier = (await applicationsOf(ctx, account)).find(
		(application) =>
			application.jobId === job.id && !canReapply(application.status),
	);
	if (earlier) return refuse("You already applied to this job.");

	const preferences = account.applyPreferences;
	const mode = input.optimizationModeOverride ?? preferences.optimizationMode;
	const unread = input.sendWithoutReview === true;
	const autoApprove = unread || preferences.autoApproveResume === true;
	const reviewBeforeSubmit = !unread && preferences.reviewBeforeSubmit === true;
	const tailored = mode !== "OFF";

	account.remaining -= 1;
	await ctx.db.patch("sandboxAccounts", account._id, {
		remaining: account.remaining,
	});
	const id = await ctx.db.insert("sandboxApplications", {
		userId: account.userId,
		jobId: job.id,
		status: "OPTIMIZING_RESUME",
		step: 0,
		redos: 0,
		tailored,
		autoApprove,
		reviewBeforeSubmit,
		formApproved: false,
		form: {
			personalInformation: account.personalInformation,
			authorization: account.workAuthorization.US,
		},
		edits: {},
	});
	const application = await ctx.db.get("sandboxApplications", id);
	if (!application) throw new Error("The new application is missing.");
	if (tailored) await tailor(ctx, application);
	else await queue(ctx, application);
	return {
		success: true,
		message: tailored
			? "Tailoring your resume for this job."
			: "Queued with your resume as written.",
		status: tailored ? "OPTIMIZING_RESUME" : "READY",
		applicationId: id,
		jobId: job.id,
		companyName: job.companyName,
		waitsFor: [
			...(tailored && !autoApprove ? ["PENDING_RESUME_REVIEW"] : []),
			...(reviewBeforeSubmit && job.scenario !== "no_pause"
				? ["PENDING_SUBMIT_REVIEW"]
				: []),
		],
	};
}

const tailor = (
	ctx: MutationCtx,
	application: Application,
	changes: Partial<Application> = {},
) =>
	moveTo(
		ctx,
		application,
		"OPTIMIZING_RESUME",
		{ status: "PENDING_RESUME_REVIEW", afterMs: TAILORING_MS },
		changes,
	);

function checkEdits(application: Application, job: SandboxJob, edits: Json) {
	const fields = new Map(
		formOf(application, job).map((field) => [field.fieldId, field]),
	);
	for (const [id, value] of Object.entries(edits)) {
		const field = fields.get(id);
		if (!field?.editable) {
			throw new ToolRefused(`"${id}" is not a field you can edit.`);
		}
		const isBoolean = field.kind === "checkbox";
		const isList = field.kind === "multiselect";
		if (
			(typeof value === "boolean") !== isBoolean ||
			Array.isArray(value) !== isList
		) {
			throw new ToolRefused(`"${field.label}" got the wrong kind of answer.`);
		}
		const allowed = field.options?.map((option) => option.value);
		for (const answer of Array.isArray(value) ? value : [value]) {
			if (allowed && !allowed.includes(answer as string)) {
				throw new ToolRefused(`"${field.label}" doesn’t offer "${answer}".`);
			}
		}
	}
}

// ─── The tools ──────────────────────────────────────────────────────────────

type Tool = (ctx: MutationCtx, account: Account, input: Json) => unknown;

export const TOOLS: Record<string, Tool> = {
	"get-application-balance": (_ctx, { remaining }) => ({
		monthly: { used: 0, limit: 0, remaining: 0 },
		free: {
			used: Math.max(0, FREE_APPLICATIONS - remaining),
			limit: FREE_APPLICATIONS,
			remaining,
		},
		pack: { used: 0, lifetime: 0, remaining: 0 },
		total: remaining,
		isAdminBypass: false,
	}),

	"get-job-recommendations": (_ctx, _account, input) => {
		const { page, limit, datePosted, ...filters } = input as {
			page: number;
			limit: number;
			datePosted: string;
			search?: string;
			jobTypes?: string[];
			workplaceTypes?: string[];
			locations?: string[];
			autoApplyOnly?: boolean;
			excludeJobIds?: string[];
		} & Json;
		const {
			search,
			jobTypes,
			workplaceTypes,
			locations,
			autoApplyOnly,
			excludeJobIds,
		} = filters;
		const known = [
			"search",
			"jobTypes",
			"workplaceTypes",
			"locations",
			"autoApplyOnly",
			"excludeJobIds",
			"searchScope",
		];
		notSimulated(
			filters,
			...Object.keys(filters).filter((name) => !known.includes(name)),
		);
		const days: Record<string, number> = {
			"6h": 0.25,
			"24h": 1,
			"1d": 1,
			"7d": 7,
			"14d": 14,
			"30d": 30,
			all: Number.POSITIVE_INFINITY,
		};
		// "react|frontend" finds either. Every word of one side has to match.
		const searches = (search ?? "")
			.toLowerCase()
			.split("|")
			.map((side) => side.split(/\s+/).filter(Boolean));
		// "city:Austin", "state:CA" or "country:US". Every sandbox job is in the US.
		const inPlace = (job: SandboxJob, place: string) => {
			const [kind, name = ""] = place.split(":");
			return kind === "country"
				? name === "US"
				: (kind === "state" ? job.city.split(", ")[1] : job.city)
						?.toLowerCase()
						.includes((name || kind).toLowerCase()) === true;
		};
		// Jobs from before turn up only when every field is searched, which the app does
		// to find the posting behind an old application, and never to suggest jobs.
		const pool =
			input.searchScope === "all" ? [...JOBS, ...PAST_JOBS] : JOBS;
		const matches = pool.filter(
			(job) =>
				job.daysAgo <= days[datePosted] &&
				!excludeJobIds?.includes(job.id) &&
				(!jobTypes?.length || jobTypes.includes(job.jobType)) &&
				(!workplaceTypes?.length ||
					workplaceTypes.includes(job.workplaceType)) &&
				(!locations?.length ||
					locations.some((place) => inPlace(job, place))) &&
				(!autoApplyOnly || job.scenario !== "unsupported") &&
				searches.some((words) =>
					words.every((word) =>
						(input.searchScope === "title"
							? [job.title]
							: [job.title, job.companyName, ...job.skillTags]
						)
							.join(" ")
							.toLowerCase()
							.includes(word),
					),
				),
		);
		const start = (page - 1) * limit;
		const now = Date.now();
		return {
			jobs: matches
				.slice(start, start + limit)
				.map((job) => jobPosting(job, false, now)),
			hasMore: matches.length > start + limit,
			pagination: { page, limit, total: matches.length },
			...(matches.length <= start && {
				zeroResultReason: matches.length
					? "PAGINATION_EXCEEDED"
					: "FILTERS_NARROW",
				activeFilters: { datePosted, ...filters },
			}),
		};
	},

	"get-job-details": (_ctx, _account, { jobId }) => ({
		job: jobPosting(
			PAST_JOBS.find((job) => job.id === jobId) ?? jobFor(String(jobId)),
			true,
			Date.now(),
		),
	}),

	"get-matching-profile-summary": (_ctx, account) => ({
		profileName: "Default resume",
		resumeProfileId: null,
		embeddingTextSkills: `${account.personalInformation.summary} Skills: ${RESUME.skillCategories.flatMap((group) => group.skills).join(", ")}.`,
		lastEnriched: new Date(account._creationTime).toISOString(),
		profileUpdatedAt: new Date(account._creationTime).toISOString(),
		targetRoles: ["Frontend Engineer", "Product Engineer"],
		retargetedAt: null,
	}),

	"list-resume-profiles": (_ctx, account) => [
		{
			id: RESUME_PROFILE_ID,
			name: "Default resume",
			isDefault: true,
			resumeFormat: "PDF",
			hasResume: true,
			updatedAt: new Date(account._creationTime).toISOString(),
		},
	],

	"get-resume-profile": (_ctx, account, { resumeProfileId }) => {
		if (resumeProfileId !== RESUME_PROFILE_ID) {
			throw new ToolRefused("Resume profile not found.");
		}
		return {
			id: RESUME_PROFILE_ID,
			name: "Default resume",
			isDefault: true,
			data: { personalInformation: account.personalInformation, ...RESUME },
		};
	},

	"get-profile-status": (_ctx, account) => ({
		onboardingComplete: true,
		hasResume: true,
		profileExtractionStatus: "completed",
		profileExtractionError: null,
		missingForApplication: missingFields(account),
		optionalFilled: {
			phone: !!account.personalInformation.phone,
			linkedinUrl: !!account.personalInformation.linkedinUrl,
			applicationPassword: false,
		},
		applyPreferences: account.applyPreferences,
	}),

	"get-evaluation-summary": async (ctx, account) => {
		const applications = await applicationsOf(ctx, account);
		const count = (...statuses: Status[]) =>
			applications.filter((row) => statuses.includes(row.status)).length;
		const missing = missingFields(account);
		return {
			verdict: missing.length
				? "The profile needs a few answers before applying."
				: "Ready to apply.",
			nextSteps: [],
			account: { applicationsRemaining: account.remaining, plan: "free" },
			profile: {
				readyToApply: !missing.length,
				extractionStatus: "completed",
				missingForApplication: missing,
			},
			applications: {
				total: applications.length,
				counts: {
					counted: Math.min(50, applications.length),
					sent: count("COMPLETED"),
					sending: count("RUNNING"),
					queued: count("READY"),
					tailoring: count("OPTIMIZING_RESUME"),
					needsReview: count("PENDING_RESUME_REVIEW", "PENDING_SUBMIT_REVIEW"),
					failed: count("FAILED"),
					skipped: count("SKIPPED"),
					appliedByPerson: 0,
					reapplied: 0,
				},
				recent: applications.slice(0, 20).map(applicationRow),
				medianMinutesToSend: null,
			},
		};
	},

	"set-personal-info": async (ctx, account, input) => {
		const personalInformation = merge(
			account.personalInformation,
			needsChange(input),
		);
		await ctx.db.patch("sandboxAccounts", account._id, { personalInformation });
		return { personalInformation };
	},

	"set-work-authorization": async (ctx, account, input) => {
		const country = String(input.countryCode ?? "US");
		const saved = merge(
			(account.workAuthorization[country] as Json | undefined) ?? {},
			needsChange(input),
		);
		if (saved.isAuthorizedToWork == null || saved.needsSponsorship == null) {
			throw new ToolRefused(
				"A new country needs both isAuthorizedToWork and needsSponsorship.",
			);
		}
		await ctx.db.patch("sandboxAccounts", account._id, {
			workAuthorization: { ...account.workAuthorization, [country]: saved },
		});
		return { countryCode: country, ...saved };
	},

	"set-application-preferences": async (ctx, account, input) => {
		needsChange(input);
		const saved = {
			workPreferences: merge(account.workPreferences, input.workPreferences),
			backgroundCheck: merge(account.backgroundCheck, input.backgroundCheck),
			additionalInfo:
				(input.additionalInfo as string | undefined) ?? account.additionalInfo,
		};
		await ctx.db.patch("sandboxAccounts", account._id, saved);
		return saved;
	},

	"get-apply-preferences": (_ctx, account) => account.applyPreferences,

	"set-apply-preferences": async (ctx, account, input) => {
		const applyPreferences = merge(
			account.applyPreferences,
			needsChange(input),
		);
		await ctx.db.patch("sandboxAccounts", account._id, { applyPreferences });
		return applyPreferences;
	},

	"apply-to-job": async (ctx, account, input) => {
		notSimulated(input, "resumeProfileId");
		const given = [input.jobId, input.jobIds, input.url].filter(
			(value) => value !== undefined,
		);
		if (given.length !== 1) {
			throw new ToolRefused("Pass exactly one of jobId, jobIds or url.");
		}
		const ids =
			input.url !== undefined
				? [String(input.url).replace("https://jobs.example.com/", "")]
				: ((input.jobIds as string[] | undefined) ?? [String(input.jobId)]);
		const results = [];
		for (const id of ids) {
			const job = JOBS.find((item) => item.id === id);
			const result: Json = job
				? await applyToOne(ctx, account, job, input)
				: { success: false, jobId: id, message: "Job not found." };
			if (input.url !== undefined) result.url = input.url;
			results.push(result);
			// These two stop a batch. The others only skip their own job.
			if (/^(out of applications|profile is missing)/.test(`${result.message}`))
				break;
		}
		const started = results.filter((result) => result.success).length;
		return {
			results,
			trackingUrl: "https://applications.example.com",
			remainingBalance: account.remaining,
			summary: `Started ${started} of ${ids.length} ${ids.length === 1 ? "application" : "applications"}.`,
		};
	},

	"list-applications": async (ctx, account, input) => {
		notSimulated(input, "countBy", "groupBy", "fields", "startDate", "endDate");
		const all = await applicationsOf(ctx, account);
		const filter = String(input.filter ?? "all");
		const query = String(input.query ?? "").toLowerCase();
		const page = Number(input.page ?? 1);
		const limit = Number(input.limit ?? 20);
		const rows = all
			.filter((row) => filter === "all" || BUCKETS[filter].includes(row.status))
			.map(applicationRow)
			.filter((row) =>
				[row.jobTitle, row.companyName, row.url].some((text) =>
					text.toLowerCase().includes(query),
				),
			);
		if (input.sort === "oldest") rows.reverse();
		return {
			applications: rows.slice((page - 1) * limit, page * limit),
			hasMore: rows.length > page * limit,
			...(input.includeCounts !== false && {
				counts: {
					all: all.length,
					...Object.fromEntries(
						Object.entries(BUCKETS).map(([name, statuses]) => [
							name,
							all.filter((row) => statuses.includes(row.status)).length,
						]),
					),
				},
			}),
		};
	},

	// A made-up history, plus what the sandbox sent.
	"list-tracked-applications": async (ctx, account, input) => {
		if (input.countBy !== undefined && input.countBy !== "month") {
			throw new ToolRefused("The sandbox only counts by month.");
		}
		const now = Date.now();
		const from = Date.parse(
			String(input.startDate ?? new Date(now - 182 * DAY_MS).toISOString()),
		);
		const to = input.endDate
			? Date.parse(String(input.endDate)) + DAY_MS
			: Number.POSITIVE_INFINITY;
		const months = new Map<string, Record<string, number>>();
		const add = (time: number, counts: Record<string, number>) => {
			if (time < from || time >= to) return;
			const month = new Date(time).toISOString().slice(0, 7);
			const total = months.get(month) ?? {};
			for (const [status, count] of Object.entries(counts)) {
				total[status] = (total[status] ?? 0) + count;
			}
			months.set(month, total);
		};
		const today = new Date(now);
		for (let back = 1; back < 12; back++) {
			add(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - back, 15), {
				APPLIED: 3 + ((back * 5) % 9),
				GHOSTED: 2 + ((back * 3) % 5),
				REJECTED: 1 + (back % 3),
				INTERVIEWING: back % 3 ? 1 : 2,
			});
		}
		const sent = (await applicationsOf(ctx, account)).filter(
			(row) => row.sentAt !== undefined,
		);
		for (const row of sent) add(row.sentAt as number, { APPLIED: 1 });
		const history = HISTORY.map((row) => historyRow(row, now));
		for (const row of history) {
			// Earlier months already have their made-up counts.
			if (row.dateApplied.slice(0, 7) === today.toISOString().slice(0, 7)) {
				add(Date.parse(row.dateApplied), { [row.status]: 1 });
			}
		}
		const latest = now - Number(input.minDaysSinceApplied ?? 0) * DAY_MS;
		const query = String(input.query ?? "").toLowerCase();
		const rows = [
			...sent.map((row) => ({
				...applicationRow(row),
				positionTitle: jobFor(row.jobId).title,
				status: "APPLIED",
				dateApplied: new Date(row.sentAt as number).toISOString(),
			})),
			...history,
		]
			.filter((row) => {
				const time = Date.parse(row.dateApplied);
				return (
					time >= from &&
					time < to &&
					time <= latest &&
					(!input.status || row.status === input.status) &&
					`${row.companyName} ${row.positionTitle}`.toLowerCase().includes(query)
				);
			})
			.sort((a, b) => b.dateApplied.localeCompare(a.dateApplied));
		if ((input.order ?? input.sort) === "oldest") rows.reverse();
		const [page, limit] = [Number(input.page), Number(input.limit)];
		return {
			applications: rows.slice((page - 1) * limit, page * limit),
			...(input.countBy && {
				countsBy: [...months]
					.sort()
					.map(([period, counts]) => ({ period, counts })),
			}),
		};
	},

	"get-application-status": async (ctx, account, input) => {
		const application = await applicationFor(ctx, account, input);
		const job = jobFor(application.jobId);
		const { status } = application;
		const include = (input.include as string[] | undefined) ?? [];
		const ready = status !== "OPTIMIZING_RESUME";
		return {
			...applicationRow(application),
			needsAction: BUCKETS.needs.includes(status),
			isTerminal: ENDED.includes(status),
			isRefunded: canReapply(status),
			suggestedNextTool: NEXT_TOOL[status] ?? null,
			resume: { ready, include: ["optimizedProfile", "resumePdfUrl"] },
			...(ready &&
				include.includes("optimizedProfile") && {
					optimizedProfile: application.tailored
						? tailoredResume(
								application.form.personalInformation,
								job,
								application.redos,
							)
						: {
								personalInformation: application.form.personalInformation,
								...RESUME,
							},
				}),
			// No PDF is made, and no cover letter is written.
			...(include.includes("resumePdfUrl") && { resumePdfUrl: null }),
			...(include.includes("coverLetterHtml") && { coverLetterHtml: null }),
			...(include.includes("coverLetterText") && { coverLetterText: null }),
		};
	},

	"approve-application": async (ctx, account, input) => {
		const application = await applicationFor(ctx, account, input);
		if (application.status !== "PENDING_RESUME_REVIEW") {
			throw new ToolRefused(
				`This application isn’t waiting for approval. It is ${application.status}.`,
			);
		}
		await queue(ctx, application, {
			...(input.sendWithoutReview === true && { reviewBeforeSubmit: false }),
		});
		return {
			success: true,
			applicationId: application._id,
			status: "READY",
			message: "Approved. The application is queued.",
		};
	},

	"regenerate-resume": async (ctx, account, input) => {
		const application = await applicationFor(ctx, account, input);
		if (!application.tailored || !BUCKETS.needs.includes(application.status)) {
			throw new ToolRefused(
				"INVALID_STATUS: This resume can’t be redone right now.",
			);
		}
		if (application.redos >= MAX_REDOS) {
			throw new ToolRefused(
				"REDO_LIMIT_REACHED: This resume was already redone 3 times.",
			);
		}
		const redos = application.redos + 1;
		await tailor(ctx, application, { redos, edits: {}, autoApprove: false });
		if (input.applyToFuture === true && input.instructions) {
			await ctx.db.patch("sandboxAccounts", account._id, {
				applyPreferences: {
					...account.applyPreferences,
					resumeInstructions: input.instructions,
				},
			});
		}
		return {
			success: true,
			applicationId: application._id,
			status: "OPTIMIZING_RESUME",
			redosRemaining: MAX_REDOS - redos,
		};
	},

	"skip-optimization": async (ctx, account, input) => {
		const application = await applicationFor(ctx, account, input);
		if (
			!["OPTIMIZING_RESUME", "PENDING_RESUME_REVIEW"].includes(
				application.status,
			)
		) {
			throw new ToolRefused(
				`INVALID_STATUS: This application is ${application.status}.`,
			);
		}
		await queue(ctx, application, { tailored: false });
		return {
			success: true,
			applicationId: application._id,
			status: "READY",
			message: "Sending your resume as written.",
		};
	},

	"get-application-review": async (ctx, account, input) => {
		const application = await applicationFor(ctx, account, input);
		if (application.status !== "PENDING_SUBMIT_REVIEW") {
			return { awaitingReview: false };
		}
		const job = jobFor(application.jobId);
		const fields = formOf(application, job);
		return {
			awaitingReview: true,
			listingId: job.id,
			applicationId: application._id,
			removableFieldIds: [],
			requiredUnanswered: unansweredIn(application, job).map(
				({ fieldId, label, kind }) => ({ key: fieldId, label, kind }),
			),
			fields: fields.map((field) => {
				const chosen = field.options
					?.filter((option) => [field.value].flat().includes(option.value))
					.map((option) => option.label);
				const display = chosen?.join(", ") ?? String(field.value ?? "");
				return { ...field, display: display || undefined };
			}),
			editableFieldIds: fields
				.filter((field) => field.editable)
				.map((field) => field.fieldId),
		};
	},

	"submit-application-review": async (ctx, account, input) => {
		notSimulated(input, "proposalId");
		const application = await applicationFor(ctx, account, input);
		if (application.status !== "PENDING_SUBMIT_REVIEW") {
			throw new ToolRefused(
				"409: This application isn’t paused for review. It was already submitted or stopped.",
			);
		}
		if (input.decision === "reject") {
			await refund(ctx, application);
			await moveTo(ctx, application, "SKIPPED");
			return {
				success: true,
				applicationId: application._id,
				status: "SKIPPED",
			};
		}
		const job = jobFor(application.jobId);
		const edits = (input.edits as Application["edits"] | undefined) ?? {};
		checkEdits(application, job, edits);
		const answered = { ...application, edits };
		const missing = unansweredIn(answered, job);
		if (missing.length) {
			throw new ToolRefused(
				`Required answers are missing: ${missing.map((field) => field.label).join(", ")}`,
			);
		}
		await moveTo(
			ctx,
			application,
			"RUNNING",
			{
				status: job.scenario === "fails" ? "FAILED" : "COMPLETED",
				afterMs: FILLING_MS,
			},
			{ edits, formApproved: true },
		);
		return { success: true, applicationId: application._id, status: "RUNNING" };
	},

	"stop-applications": async (ctx, account, input) => {
		const stopped: string[] = [];
		const alreadySent: string[] = [];
		const notStopped: { applicationId: string; status: Status }[] = [];
		const notFound: string[] = [];
		const beingSent: string[] = [];
		for (const id of new Set(input.applicationIds as string[])) {
			const application = await findApplication(ctx, account, id);
			if (!application) {
				notFound.push(id);
				continue;
			}
			const { status } = application;
			if (status === "COMPLETED") alreadySent.push(id);
			else if (status === "RUNNING" || canReapply(status)) {
				notStopped.push({ applicationId: id, status });
			} else {
				await refund(ctx, application);
				await moveTo(ctx, application, "SKIPPED");
				stopped.push(id);
			}
			if (status === "COMPLETED" || status === "RUNNING") {
				beingSent.push(jobFor(application.jobId).companyName);
			}
		}
		return {
			stopped,
			alreadySent,
			notStopped,
			notFound,
			...(beingSent.length && {
				tellUser: `Already sent or being sent: ${beingSent.join(", ")}.`,
			}),
		};
	},

	// ─── Inbox and networking ─────────────────────────────────────────────────

	"list-inbox-messages": (_ctx, _account, input) => {
		notSimulated(input, "countBy", "startDate", "endDate", "from");
		const query = String(input.query ?? "").toLowerCase();
		const since = input.sinceDays
			? Date.now() - Number(input.sinceDays) * DAY_MS
			: 0;
		const rows = mailbox(Date.now()).filter(
			(message) =>
				(!input.category || message.category === input.category) &&
				(!input.unreadOnly || !message.read) &&
				Date.parse(message.receivedAt) >= since &&
				[message.from, message.fromName, message.subject, message.body].some(
					(text) => text.toLowerCase().includes(query),
				),
		);
		const [page, limit] = [Number(input.page), Number(input.limit)];
		return {
			coverage: { complete: rows.length <= page * limit, total: rows.length },
			messages: rows
				.slice((page - 1) * limit, page * limit)
				.map(({ body: _, ...row }) => row),
			pagination: { page, limit, total: rows.length },
		};
	},

	"get-inbox-message": (_ctx, _account, { messageId, bodyMaxChars }) => {
		const message = mailbox(Date.now()).find(({ id }) => id === messageId);
		if (!message) throw new ToolRefused("Message not found");
		return { ...message, body: message.body.slice(0, Number(bodyMaxChars)) };
	},

	"find-networking-contacts": async (ctx, account, input) => {
		if ((input.applicationId === undefined) === (input.company === undefined)) {
			throw new ToolRefused("Pass exactly one of applicationId or company.");
		}
		let jobTitle: string | undefined;
		let companyName: string | undefined;
		if (input.applicationId !== undefined) {
			const application = await applicationFor(ctx, account, input);
			if (application.status !== "COMPLETED") {
				throw new ToolRefused("That application hasn’t been sent.");
			}
			const job = jobFor(application.jobId);
			jobTitle = job.title;
			companyName = job.companyName;
		} else companyName = companyNamed(String(input.company));
		const network = networkOf(account);
		if (!companyName) {
			return {
				outcome: "company_not_found",
				message: "Try the company’s website domain.",
				company: { name: input.company, domain: null },
				recommendedContact: null,
				contacts: [],
				usage: usageOf(network),
			};
		}
		const isNew = !network.companies.includes(companyName);
		if (isNew && network.used >= NETWORK_LIMIT) {
			return {
				outcome: "daily_limit",
				message: "Today’s networking lookups are used up. They come back tomorrow.",
				company: { name: companyName, domain: null },
				recommendedContact: null,
				contacts: [],
				usage: usageOf(network),
			};
		}
		if (isNew) {
			network.used++;
			network.companies.push(companyName);
			await ctx.db.patch("sandboxAccounts", account._id, { network });
		}
		const contacts = contactsAt(companyName).map((contact) =>
			contactRow(contact, network),
		);
		return {
			outcome: isNew ? "found" : "already_found",
			message: "Write to the recommended contact.",
			company: { name: companyName, domain: null },
			...(jobTitle && { jobTitle, applicationId: input.applicationId }),
			recommendedContact: {
				...contacts[0],
				reason: "They know you from an earlier job.",
			},
			contacts,
			usage: usageOf(network),
		};
	},

	"find-contact-email": async (ctx, account, { contactId }) => {
		const { contact, network } = knownContact(account, String(contactId));
		const email = emailOf(contact);
		const known = network.checked.includes(contact.contactId);
		if (!known && network.used >= NETWORK_LIMIT) {
			return {
				outcome: "daily_limit",
				message: "Today’s networking lookups are used up. They come back tomorrow.",
				contact: contactRow(contact, network),
				usage: usageOf(network),
			};
		}
		if (!known) {
			// Uses no lookup of its own, as in the one real check (convex/lib/emails.ts).
			network.checked.push(contact.contactId);
			await ctx.db.patch("sandboxAccounts", account._id, { network });
		}
		return {
			outcome: email ? (known ? "already_verified" : "verified") : "unavailable",
			message: email
				? "Write the email and save it."
				: "No verified email. Send a LinkedIn note instead.",
			contact: contactRow(contact, network),
			usage: usageOf(network),
		};
	},

	"save-outreach-draft": async (ctx, account, input) => {
		const { contact, network } = knownContact(account, String(input.contactId));
		const channel = input.channel as "email" | "linkedin";
		let message = String(input.message).trim();
		if (channel === "email" && !input.subject) {
			throw new ToolRefused("An email needs a subject.");
		}
		if (channel === "linkedin") {
			const first = contact.fullName.split(" ")[0];
			if (!message.startsWith(`Hi ${first},`)) {
				throw new ToolRefused(`Start the note with "Hi ${first},".`);
			}
			if (!LINKEDIN_CLOSES.some((close) => message.endsWith(close))) {
				message += ` ${LINKEDIN_CLOSES[0]}`;
			}
			if (message.length > 160) {
				throw new ToolRefused(
					`The note is ${message.length} characters with its close. Keep it to 160.`,
				);
			}
		}
		const draft = `${contact.contactId}:${channel}`;
		if (!network.drafts.includes(draft)) {
			network.drafts.push(draft);
			await ctx.db.patch("sandboxAccounts", account._id, { network });
		}
		return {
			contactId: contact.contactId,
			fullName: contact.fullName,
			companyName: contact.companyName,
			channel,
			to: contactRow(contact, network).email,
			subject: channel === "email" ? input.subject : null,
			message,
			replaced: false,
			linkedinUrl: contact.linkedinUrl,
		};
	},
};

const LINKEDIN_CLOSES = [
	"Thought it'd be great to connect.",
	"Open to connecting?",
	"Could we connect?",
	"Worth connecting?",
	"Hope we can connect.",
	"Would you be open to a quick chat?",
];

/** What they have looked up. The allowance starts over each day. */
function networkOf(account: Account) {
	const day = new Date().toISOString().slice(0, 10);
	const saved = account.network;
	return {
		day,
		used: saved?.day === day ? saved.used : 0,
		companies: [...(saved?.companies ?? [])],
		checked: [...(saved?.checked ?? [])],
		drafts: [...(saved?.drafts ?? [])],
	};
}
type Network = ReturnType<typeof networkOf>;

const usageOf = ({ used }: Network) => ({
	used,
	limit: NETWORK_LIMIT,
	remaining: Math.max(0, NETWORK_LIMIT - used),
});

function contactRow(
	person: ReturnType<typeof contactsAt>[number],
	network: Network,
) {
	const { canEmail: _, ...contact } = person;
	const checked = network.checked.includes(contact.contactId);
	const email = checked ? emailOf(person) : null;
	return {
		...contact,
		email,
		emailStatus: email ? "verified" : checked ? "unavailable" : "not_checked",
		hasDraft: network.drafts.some((key) => key.startsWith(contact.contactId)),
	};
}

function knownContact(account: Account, contactId: string) {
	const contact = contactById(contactId);
	const network = networkOf(account);
	if (!contact || !network.companies.includes(contact.companyName)) {
		throw new ToolRefused("Contact not found");
	}
	return { contact, network };
}
