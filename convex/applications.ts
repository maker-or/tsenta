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

type Known = {
	pausesOnForm: { applicationId: string; pausesOnForm: boolean }[];
	submitted: string[];
};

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
	};
}

export type Application = NonNullable<ReturnType<typeof parseApplication>>;

async function readApplications(
	ctx: ActionCtx,
	userId: Id<"users">,
	callTool: CallTool,
): Promise<Application[]> {
	const [result, known]: [Raw, Known] = await Promise.all([
		callTool("list-applications", { limit: 100, includeCounts: false }),
		ctx.runQuery(internal.approvals.known, { userId }),
	]);
	const rows = result.applications ?? result.items ?? result.rows;
	if (!Array.isArray(rows)) throw unexpected("list-applications", result);
	return asRecords(rows)
		.map((row) => parseApplication(row, known))
		.filter((row) => row !== null);
}

async function begin(ctx: ActionCtx, sessionToken: string) {
	const userId = await requireUser(ctx, sessionToken);
	return { userId, callTool: await tsentaFor(ctx, userId) };
}

/** Newest first. */
export const list = action({
	args: { sessionToken: v.string() },
	handler: async (ctx, { sessionToken }): Promise<Application[]> => {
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
			throw appError("tsenta", "Add your resume on Tsenta before applying.");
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

/** Why an application wasn't sent, in Tsenta's words. */
export const failure = action({
	args: { sessionToken: v.string(), applicationId: v.string() },
	handler: async (ctx, { sessionToken, applicationId }) => {
		const { callTool } = await begin(ctx, sessionToken);
		const status = await callTool("get-application-status", { applicationId });
		const message = asRecord(status.statusMessage);
		return {
			title: asString(message?.title) ?? asString(status.statusMessage),
			description: asString(message?.description),
			refunded: status.isRefunded === true,
			canReapply: status.canReapply === true,
		};
	},
});

// ─── The buttons ────────────────────────────────────────────────────────────

/** Records the yes, does it, and records how that went. */
async function approve(
	ctx: ActionCtx,
	approval: {
		userId: Id<"users">;
		kind: "apply" | "resume" | "submit" | "stop";
		target: string;
		seen?: string;
	},
	read: (result: Raw) => {
		applicationId?: string;
		pausesOnForm?: boolean;
	} = () => ({}),
	check?: () => Promise<{ edits?: Raw }>,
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
		// Nothing happened if Tsenta was never asked, or said no.
		const refused =
			!asked ||
			(error instanceof ConvexError &&
				["tsenta", "refused"].includes(
					(error.data as { code?: string }).code ?? "",
				));
		await ctx.runMutation(internal.approvals.settle, {
			id,
			state: refused ? "failed" : "unknown",
		});
		throw error;
	}
}

/** Tsenta writes some refusals for software. These are for the person. */
function refusal(result: Raw, otherwise: string) {
	const message = asString(result.message) ?? "";
	if (/^out of applications/i.test(message)) {
		return appError("refused", "You have no applications left.");
	}
	if (/profile is missing/i.test(message)) {
		// Trying again asks for it.
		return appError("tsenta", "Tsenta needs a few more details from you.");
	}
	const final =
		/closed|expired|no longer|already applied|not (yet )?support|unsupported/i;
	return appError(
		final.test(message) ? "refused" : "tsenta",
		message || otherwise,
	);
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
			(await readApplications(ctx, userId, callTool)).some(
				(item) =>
					item.jobId === jobId &&
					item.stage !== "failed" &&
					item.stage !== "skipped",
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
