// Applying to a job, one step at a time: missing details, the tailored resume, the
// filled form, then sending. Each step here starts from a button the person pressed.
// Tsenta keeps the applications; Convex keeps only the record of each yes.
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, action } from "./_generated/server";
import { requireUser } from "./auth";
import { sha256 } from "./lib/crypto";
import { editsFor, readForm } from "./lib/employerForm";
import { appError } from "./lib/errors";
import { unexpected } from "./lib/jobs";
import { asLabel, asNumber, asRecord, asRecords, asString } from "./lib/parse";
import { questionsFor, savesFor } from "./lib/profileQuestions";
import { defaultResume } from "./lib/resume";
import { compareResumes, isReadable, type ResumeView } from "./lib/resumeDiff";
import { runApproved, saveToProfile, tsentaFor } from "./lib/tsenta";

type CallTool = Awaited<ReturnType<typeof tsentaFor>>;
type Raw = Record<string, unknown>;

/** Where an application is, in the app's words. */
export type Stage =
	| "tailoring"
	| "resume"
	| "filling"
	| "form"
	| "sending"
	| "sent"
	| "failed"
	| "skipped"
	/** A state this app doesn't handle: it continues on Tsenta. */
	| "other";

type DeadEnd = "closed" | "unsupported";
type Known = {
	pausesOnForm: { applicationId: string; pausesOnForm: boolean }[];
	submitted: string[];
	settingsChanged: string[];
	refused: { jobId: string; reason: DeadEnd }[];
};

/** Tsenta's own words for what happened, as one line. */
function wordsOf(row: Raw) {
	const message = asRecord(row.statusMessage);
	return [
		asString(message?.title) ?? asString(row.statusMessage),
		asString(message?.description),
	]
		.filter((part) => part !== null)
		.join(". ");
}

/** The job itself is the problem, so another try won't help. */
function deadEndIn(words: string): DeadEnd | null {
	if (
		/\b(job|posting|position|role|listing)\b[^.]*\b(closed|expired|no longer)\b/i.test(
			words,
		)
	) {
		return "closed";
	}
	return /not (yet )?support|unsupported/i.test(words) ? "unsupported" : null;
}

function pauses(known: Known, id: string) {
	// It was sent from the filled form, so it did pause there.
	if (known.submitted.includes(id)) return true;
	return known.pausesOnForm.find((item) => item.applicationId === id)
		?.pausesOnForm;
}

function stageOf(status: string | null, id: string, known: Known): Stage {
	switch (status) {
		case "OPTIMIZING_RESUME":
			return "tailoring";
		case "PENDING_RESUME_REVIEW":
			return "resume";
		case "PENDING_SUBMIT_REVIEW":
			return "form";
		case "READY":
		case "RUNNING":
			// Tsenta says the same while it fills the form and while it sends it.
			return pauses(known, id) && !known.submitted.includes(id)
				? "filling"
				: "sending";
		case "COMPLETED":
			return "sent";
		case "FAILED":
			return "failed";
		case "SKIPPED":
			return "skipped";
		default:
			return "other";
	}
}

/** Tsenta's own labels are sentences, too long for a list. */
const STATUS: Record<Exclude<Stage, "other">, string> = {
	tailoring: "Tailoring resume",
	resume: "Resume ready",
	filling: "Filling in the form",
	form: "Ready for your review",
	sending: "Sending",
	sent: "Sent",
	failed: "Not sent",
	skipped: "Skipped",
};

function parseApplication(row: Raw, known: Known) {
	const id = asString(row.applicationId);
	if (!id) return null;
	const stage = stageOf(asString(row.status), id, known);
	return {
		id,
		jobId: asString(row.listingId),
		title: asString(row.jobTitle) ?? asString(row.title),
		companyName: asString(row.companyName) ?? asString(row.company),
		stage,
		status: stage === "other" ? asLabel(row.status) : STATUS[stage],
		pausesOnForm: pauses(known, id) ?? null,
		/** Why it can never work, if it can't. */
		never: stage === "failed" ? deadEndIn(wordsOf(row)) : null,
		/** Tsenta's words for why it wasn't sent. */
		why: stage === "failed" ? wordsOf(row) || null : null,
		/** Their Tsenta settings were changed so that this one stops for them. */
		settingsChanged: known.settingsChanged.includes(id),
	};
}

export type Application = NonNullable<ReturnType<typeof parseApplication>>;

/** All of a person's applications, newest first, and the jobs refused for good. */
export async function readApplications(
	ctx: ActionCtx,
	userId: Id<"users">,
	callTool: CallTool,
): Promise<{ applications: Application[]; refused: Known["refused"] }> {
	async function allRows() {
		const rows = new Map<string, Raw>();
		for (let page = 1; ; page++) {
			const result = await callTool("list-applications", {
				page,
				limit: 100,
				includeCounts: false,
			});
			const found = result.applications ?? result.items ?? result.rows;
			if (!Array.isArray(found)) throw unexpected("list-applications", result);
			const before = rows.size;
			for (const row of asRecords(found)) {
				const id = asString(row.applicationId);
				if (id && !rows.has(id)) rows.set(id, row);
			}
			// A page with nothing new on it means Tsenta is repeating itself.
			if (result.hasMore !== true || rows.size === before) {
				return [...rows.values()];
			}
		}
	}
	const [rows, known]: [Raw[], Known] = await Promise.all([
		allRows(),
		ctx.runQuery(internal.approvals.known, { userId }),
	]);
	return {
		applications: rows
			.map((row) => parseApplication(row, known))
			.filter((row) => row !== null),
		refused: known.refused,
	};
}

/** Applied to, or applying now. One that failed or was skipped can be tried again. */
export const isLive = ({ stage }: Pick<Application, "stage">) =>
	stage !== "failed" && stage !== "skipped";

/** Jobs not to suggest: the ones they applied to, and the ones they passed on. */
export async function decidedJobIds(
	ctx: ActionCtx,
	userId: Id<"users">,
	callTool: CallTool,
): Promise<string[]> {
	const [{ applications }, passed] = await Promise.all([
		readApplications(ctx, userId, callTool),
		ctx.runQuery(internal.passes.jobIds, { userId }),
	]);
	const applied = applications
		.filter(isLive)
		.map(({ jobId }) => jobId)
		.filter((id) => id !== null);
	return [...new Set([...applied, ...passed])];
}

async function begin(ctx: ActionCtx, sessionToken: string) {
	const userId = await requireUser(ctx, sessionToken);
	return { userId, callTool: await tsentaFor(ctx, userId) };
}

/** Newest first. */
export const list = action({
	args: { sessionToken: v.string() },
	handler: async (
		ctx,
		{ sessionToken },
	): Promise<{
		applications: Application[];
		/** Jobs that were refused before there was an application. */
		refused: Known["refused"];
	}> => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		return await readApplications(ctx, userId, callTool);
	},
});

export const balance = action({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }): Promise<number | null> => {
		const { callTool } = await begin(ctx, sessionToken);
		return asNumber((await callTool("get-application-balance")).total);
	},
});

// ─── Missing details ────────────────────────────────────────────────────────

/** What the person still has to answer before anything can be applied to. */
export const missingDetails = action({
	args: { sessionToken: v.string() },
	handler: async (
		ctx,
		{ sessionToken },
	): Promise<ReturnType<typeof questionsFor>> => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		const [status, answered]: [Raw, boolean] = await Promise.all([
			callTool("get-profile-status"),
			ctx.runQuery(internal.approvals.authorizationAnswered, { userId }),
		]);
		if (status.hasResume === false) {
			throw appError(
				"no_resume",
				"Add your resume on Tsenta before applying.",
			);
		}
		if (!Array.isArray(status.missingForApplication)) {
			throw unexpected("get-profile-status", status);
		}
		return questionsFor(status.missingForApplication, !answered);
	},
});

export const saveDetails = action({
	args: {
		sessionToken: v.string(),
		group: v.string(),
		/** The questions that were shown. */
		labels: v.array(v.string()),
		/** The answers as JSON, since questions can't be Convex field names. */
		answers: v.string(),
	},
	handler: async (ctx, { sessionToken, group, labels, answers }) => {
		const userId = await requireUser(ctx, sessionToken);
		const save = savesFor(group, labels, answers);
		if (!save) throw appError("tsenta", "Check your answers and try again.");
		await saveToProfile(ctx, userId, save.tool, save.input);
		if (save.tool === "set-work-authorization") {
			await ctx.runMutation(internal.approvals.setAuthorizationAnswered, {
				userId,
			});
		}
	},
});

// ─── What the person looks at before saying yes ─────────────────────────────

const fingerprint = (shown: unknown) => sha256(JSON.stringify(shown));

async function readResume(callTool: CallTool, applicationId: string) {
	const [status, original] = await Promise.all([
		callTool("get-application-status", {
			applicationId,
			include: ["optimizedProfile"],
		}),
		defaultResume(callTool),
	]);
	const tailored = asRecord(status.optimizedProfile);
	if (!tailored || !original) {
		throw appError("tsenta", "Your new resume didn’t load. Try again.");
	}
	// A layout we can't read must not look like an empty resume to approve.
	if (!isReadable(original, tailored)) {
		throw unexpected("optimizedProfile", tailored);
	}
	const resume = compareResumes(original, tailored);
	return { resume, seen: await fingerprint(resume) };
}

async function readFilledForm(callTool: CallTool, applicationId: string) {
	const review = await callTool("get-application-review", { applicationId });
	if (review.awaitingReview !== true) {
		throw appError("changed", "This application has moved on.");
	}
	const { editable, fixed, blocked } = readForm(review);
	const form = { fields: editable.map(({ field }) => field), fixed, blocked };
	return { form, editable, seen: await fingerprint(form) };
}

/** The tailored resume, marked up against the original. */
export const resume = action({
	args: { sessionToken: v.string(), applicationId: v.string() },
	handler: async (
		ctx,
		{ sessionToken, applicationId },
	): Promise<{
		resume: ResumeView;
		seen: string;
		/** "maybe" when Tsenta never said if it stops at the filled form. */
		approvingSends: "yes" | "no" | "maybe";
	}> => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		const [view, known]: [Awaited<ReturnType<typeof readResume>>, Known] =
			await Promise.all([
				readResume(callTool, applicationId),
				ctx.runQuery(internal.approvals.known, { userId }),
			]);
		const stops = pauses(known, applicationId);
		return {
			...view,
			approvingSends: stops === undefined ? "maybe" : stops ? "no" : "yes",
		};
	},
});

/** The employer's form as Tsenta filled it in. */
export const form = action({
	args: { sessionToken: v.string(), applicationId: v.string() },
	handler: async (ctx, { sessionToken, applicationId }) => {
		const { callTool } = await begin(ctx, sessionToken);
		const { form, seen } = await readFilledForm(callTool, applicationId);
		return { ...form, seen };
	},
});

/** What can be done about an application that wasn't sent. */
export const failure = action({
	args: { sessionToken: v.string(), applicationId: v.string() },
	handler: async (ctx, { sessionToken, applicationId }) => {
		const { callTool } = await begin(ctx, sessionToken);
		const status = await callTool("get-application-status", { applicationId });
		return {
			never: deadEndIn(wordsOf(status)),
			refunded: status.isRefunded === true,
			canReapply: status.canReapply === true,
		};
	},
});

// ─── The buttons ────────────────────────────────────────────────────────────

const SAID_NO = [
	"tsenta",
	"refused",
	"job_closed",
	"site_unsupported",
	"out_of_coins",
];

/** Records the yes, does it, and records how that went. */
async function approve(
	ctx: ActionCtx,
	approval: {
		userId: Id<"users">;
		kind: "apply" | "resume" | "submit" | "stop" | "redo" | "original";
		target: string;
		seen?: string;
	},
	read: (result: Raw) => {
		applicationId?: string;
		pausesOnForm?: boolean;
	} = () => ({}),
	check?: () => Promise<{ edits?: Raw; instructions?: string }>,
) {
	const id: Id<"approvals"> = await ctx.runMutation(
		internal.approvals.give,
		approval,
	);
	let asked = false;
	try {
		const result = await runApproved(ctx, id, {
			check,
			onAct: () => {
				asked = true;
			},
		});
		// Tsenta can answer that it worked, and say inside that it didn't.
		if (result.success === false) {
			throw refusal(result, "Tsenta couldn’t do this. Try again.");
		}
		const details = read(result);
		await ctx.runMutation(internal.approvals.settle, {
			id,
			state: "done",
			...details,
		});
	} catch (error) {
		const code =
			error instanceof ConvexError
				? (error.data as { code?: string }).code
				: undefined;
		// Nothing happened if Tsenta was never asked, or said no.
		const refused = !asked || (code !== undefined && SAID_NO.includes(code));
		await ctx.runMutation(internal.approvals.settle, {
			id,
			state: refused ? "failed" : "unknown",
			...(code === "job_closed" && { reason: "closed" as const }),
			...(code === "site_unsupported" && { reason: "unsupported" as const }),
		});
		throw error;
	}
}

/** Tsenta writes some refusals for software. These are for the person. */
function refusal(result: Raw, otherwise: string) {
	const message = asString(result.message) ?? "";
	if (/^out of applications/i.test(message)) {
		return appError("out_of_coins", "You’re out of coins.");
	}
	if (/profile is missing/i.test(message)) {
		// Trying again asks for it.
		return appError("tsenta", "Tsenta needs a few more details from you.");
	}
	if (/already applied/i.test(message)) return appError("refused", message);
	if (/not (yet )?support|unsupported/i.test(message)) {
		return appError("site_unsupported", message);
	}
	if (/closed|expired|no longer/i.test(message)) {
		return appError("job_closed", message);
	}
	return appError("tsenta", message || otherwise);
}

/** What Tsenta says about the one job it was asked to start. */
function readStarted(raw: Raw) {
	const [result] = asRecords(raw.results);
	if (!result) throw unexpected("apply-to-job", raw);
	if (result.success !== true) {
		throw refusal(
			result,
			"Tsenta couldn’t start this application. Try again.",
		);
	}
	const waits = Array.isArray(result.waitsFor) ? result.waitsFor : [];
	return {
		applicationId: asString(result.applicationId) ?? undefined,
		pausesOnForm: waits.some((item) => /submit|form/i.test(String(item))),
	};
}

/** "Apply" on a job. Starts the resume. Nothing reaches the employer yet. */
export const start = action({
	args: { sessionToken: v.string(), jobId: v.string() },
	handler: async (ctx, { sessionToken, jobId }): Promise<void> => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		const isOpen = async () =>
			(await readApplications(ctx, userId, callTool)).applications.some(
				(item) => item.jobId === jobId && isLive(item),
			);
		// An earlier press may have worked although its answer never arrived.
		if (await isOpen()) return;
		const approval = { userId, kind: "apply" as const, target: jobId };
		try {
			await approve(ctx, approval, readStarted);
		} catch (error) {
			// Another press got there first: the person has what they asked for.
			if (!(await isOpen())) throw error;
		}
	},
});

const changed = (what: string) =>
	appError("changed", `${what} changed since you opened it. Check it again.`);

/** "Approve" on the resume they were shown. */
export const approveResume = action({
	args: {
		sessionToken: v.string(),
		applicationId: v.string(),
		seen: v.string(),
	},
	handler: async (ctx, { sessionToken, applicationId, seen }) => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		// Tsenta takes no version with an approval, so this is as close as it gets.
		await approve(
			ctx,
			{ userId, kind: "resume", target: applicationId, seen },
			undefined,
			async () => {
				const now = await readResume(callTool, applicationId);
				if (now.seen !== seen) throw changed("Your resume");
				return {};
			},
		);
	},
});

const MAX_INSTRUCTIONS = 1000;

/** "Make changes": writes the resume again, the way they asked. Nothing is sent. */
export const redoResume = action({
	args: {
		sessionToken: v.string(),
		applicationId: v.string(),
		instructions: v.string(),
	},
	handler: async (ctx, { sessionToken, applicationId, instructions }) => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		const wanted = instructions.trim().slice(0, MAX_INSTRUCTIONS);
		if (!wanted) throw appError("tsenta", "Say what should change first.");
		try {
			await approve(
				ctx,
				{
					userId,
					kind: "redo",
					target: applicationId,
					seen: await sha256(wanted),
				},
				undefined,
				async () => {
					// Tsenta would also redo one that is past this, and then it could never
					// be approved again: a resume is approved once.
					const { applications } = await readApplications(
						ctx,
						userId,
						callTool,
					);
					const now = applications.find(({ id }) => id === applicationId);
					if (now?.stage !== "resume") {
						throw appError(
							"changed",
							"This application has already moved on, so its resume can’t be changed.",
						);
					}
					return { instructions: wanted };
				},
			);
		} catch (error) {
			const said = error instanceof ConvexError ? error.data?.message : "";
			if (/REDO_LIMIT/.test(String(said))) {
				throw appError(
					"refused",
					"Tsenta can’t redo this one again. You can still use your own resume.",
				);
			}
			throw error;
		}
	},
});

/** "Use my own resume". Like approving, this sends it if the form can't pause. */
export const useOwnResume = action({
	args: { sessionToken: v.string(), applicationId: v.string() },
	handler: async (ctx, { sessionToken, applicationId }) => {
		const userId = await requireUser(ctx, sessionToken);
		await approve(ctx, { userId, kind: "original", target: applicationId });
	},
});

/** The last "Apply": sends the form they were shown, with their edits. */
export const submit = action({
	args: {
		sessionToken: v.string(),
		applicationId: v.string(),
		seen: v.string(),
		answers: v.string(),
	},
	handler: async (ctx, { sessionToken, applicationId, seen, answers }) => {
		const { userId, callTool } = await begin(ctx, sessionToken);
		await approve(
			ctx,
			{ userId, kind: "submit", target: applicationId, seen },
			undefined,
			async () => {
				const now = await readFilledForm(callTool, applicationId);
				if (now.seen !== seen) throw changed("This form");
				const edits = editsFor(now.editable, answers);
				if (!edits || now.form.blocked.length) {
					throw appError("tsenta", "Check your answers and try again.");
				}
				return { edits };
			},
		);
	},
});

/** "Skip this job". Tsenta gives the application back. */
export const stop = action({
	args: { sessionToken: v.string(), applicationId: v.string() },
	handler: async (ctx, { sessionToken, applicationId }) => {
		const userId = await requireUser(ctx, sessionToken);
		await approve(
			ctx,
			{ userId, kind: "stop", target: applicationId },
			(result) => {
				const { stopped } = result;
				if (!Array.isArray(stopped) || !stopped.includes(applicationId)) {
					throw appError(
						"tsenta",
						"It’s too late to stop this one. It’s already being sent.",
					);
				}
				return {};
			},
		);
	},
});
