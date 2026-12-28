// What the chat agent (agent/) may do for a user. The agent server proves itself
// with AGENT_SECRET, so Tsenta tokens stay in Convex. Nothing here applies, sends or
// reaches anyone: it reads, looks people up, and keeps drafts the person sends.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, action, env } from "./_generated/server";
import {
	type Application,
	decidedJobIds,
	isLive,
	readApplications,
} from "./applications";
import { waitingRows } from "./briefAgent";
import { requireUser } from "./auth";
import { sha256 } from "./lib/crypto";
import { type BriefContent, briefPart } from "./lib/brief";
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
import { hasAnswer, parseMail, parseMailList } from "./lib/mail";
import { withEmails } from "./lib/emails";
import {
	asLabel,
	asNumber,
	asRecord,
	asRecords,
	asString,
	asWebUrl,
} from "./lib/parse";
import { networkFor, tsentaFor } from "./lib/tsenta";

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

/** A posting in full, with what it says about the company. */
async function readPosting(callTool: CallTool, jobId: string) {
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
}

export const getJob = action({
	args: { ...caller, jobId: v.string() },
	handler: async (ctx, { jobId, ...args }) => {
		const callTool = await tsentaForAgent(ctx, args);
		const [posting, application] = await Promise.all([
			readPosting(callTool, jobId),
			applicationFor(ctx, args.userId, callTool, jobId),
		]);
		return { ...posting, application };
	},
});

const same = (a: string | null | undefined, b: string | null | undefined) =>
	!!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** The one that is surely meant: by its role, or because there is no other. */
function theOne<T extends { title: string | null }>(jobs: T[], role?: string) {
	const named = jobs.filter((job) => same(job.title, role));
	if (role) return named.at(0);
	return jobs.length === 1 ? jobs[0] : undefined;
}

/**
 * The posting behind something they applied to. Applications know their job. One
 * tracked from elsewhere doesn't, so that is looked for by company and role. Null
 * when it can't be told which job it was: never a guess.
 */
async function appliedPosting(
	ctx: ActionCtx,
	userId: Id<"users">,
	callTool: CallTool,
	about: { applicationId?: string; company?: string; role?: string },
) {
	const { applications } = await readApplications(ctx, userId, callTool);
	const { applicationId, company, role } = about;
	const application =
		(applicationId && applications.find(({ id }) => id === applicationId)) ||
		theOne(
			applications.filter((row) => same(row.companyName, company)),
			role,
		);
	if (application?.jobId) return await readPosting(callTool, application.jobId);
	const name = company ?? application?.companyName;
	if (!name) return null;
	const found = await callTool("get-job-recommendations", {
		search: name.replaceAll("|", " "),
		searchScope: "all",
		datePosted: "all",
		limit: 50,
	});
	const job = theOne(
		parseJobs(found).filter((row) => same(row.companyName, name)),
		role ?? application?.title ?? undefined,
	);
	return job ? await readPosting(callTool, job.id) : null;
}

export const getAppliedJob = action({
	args: { ...caller, company: v.string(), role: v.optional(v.string()) },
	handler: async (ctx, { company, role, ...args }) => {
		const callTool = await tsentaForAgent(ctx, args);
		return {
			job: await appliedPosting(ctx, args.userId, callTool, { company, role }),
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

// ─── Mail ───────────────────────────────────────────────────────────────────

export const listMail = action({
	args: { ...caller, query: v.optional(v.string()), sinceDays: v.number() },
	handler: async (ctx, { query, sinceDays, ...args }) => {
		const callTool = await tsentaForAgent(ctx, args);
		const result = await callTool("list-inbox-messages", {
			...(query && { query }),
			sinceDays,
			limit: 20,
		});
		return {
			messages: parseMailList(result),
			note: "Only mail sent to their Tsenta inbox is here. An employer may also have written to their own email.",
		};
	},
});

export const readMail = action({
	args: { ...caller, messageId: v.string() },
	handler: async (ctx, { messageId, ...args }) => {
		const callTool = await tsentaForAgent(ctx, args);
		const raw = await callTool("get-inbox-message", { messageId });
		const mail = parseMail(raw);
		if (!mail) throw appError("refused", "That message can’t be read here.");
		return { ...mail, body: plainText(asString(raw.body) ?? "") };
	},
});

/** Sent a while ago, with no answer in their Tsenta inbox. */
export const quietApplications = action({
	args: caller,
	handler: async (ctx, args) => {
		const callTool = await tsentaForAgent(ctx, args);
		const waiting = await waitingRows(callTool);
		const rows = await Promise.all(
			waiting.map(async (row) => {
				const company = asString(row.companyName);
				if (!company) return null;
				const mail = parseMailList(
					await callTool("list-inbox-messages", {
						query: company.slice(0, 120),
						limit: 20,
					}),
				);
				return hasAnswer(mail, company)
					? null
					: {
							company,
							role: asString(row.positionTitle),
							applicationId: asString(row.applicationId),
							dateApplied: asString(row.dateApplied),
						};
			}),
		);
		return { applications: rows.filter((row) => row !== null) };
	},
});

// ─── Networking ─────────────────────────────────────────────────────────────

/** Only a real LinkedIn profile gets a button that says so. */
function linkedinUrl(value: unknown) {
	const url = asWebUrl(value);
	if (!url) return null;
	const { hostname } = new URL(url);
	return hostname === "linkedin.com" || hostname.endsWith(".linkedin.com")
		? url
		: null;
}

function parseContact(raw: Record<string, unknown> | null) {
	const contactId = asString(raw?.contactId);
	const fullName = asString(raw?.fullName);
	if (!raw || !contactId || !fullName) return null;
	return {
		contactId,
		fullName,
		title: asString(raw.title),
		// Sent in either case, such as hiring_manager.
		kind: asLabel(asString(raw.kind)?.toUpperCase()),
		/** How they know each other. Often there is nothing. */
		connectionReason: asString(raw.connectionReason),
		/** Why Tsenta picked them. Only on the recommended one. */
		reason: asString(raw.reason),
		linkedinUrl: linkedinUrl(raw.linkedinUrl),
		emailStatus: asString(raw.emailStatus),
		email: asString(raw.email),
	};
}

const usageOf = (raw: unknown) => {
	const remaining = asNumber(asRecord(raw)?.remaining);
	return { lookupsLeftToday: remaining };
};

/** How many people the chat shows as cards (src/components/agent-chat.tsx). */
const SHOWN_CONTACTS = 3;

export const findContacts = action({
	args: {
		...caller,
		company: v.optional(v.string()),
		applicationId: v.optional(v.string()),
		role: v.optional(v.string()),
	},
	handler: async (ctx, { secret, userId, company, applicationId, role }) => {
		await requireAgent(secret);
		const callTool = await networkFor(ctx, userId);
		const result = await callTool(
			"find-networking-contacts",
			applicationId ? { applicationId } : { company },
		);
		// The people are what they asked for, so they show without the posting too.
		const job = await appliedPosting(
			ctx,
			userId,
			await tsentaFor(ctx, userId),
			{
				applicationId,
				company:
					asString(asRecord(result.company)?.name) ?? company ?? undefined,
				role: role ?? asString(result.jobTitle) ?? undefined,
			},
		).catch(() => null);
		const recommended = parseContact(asRecord(result.recommendedContact));
		// The first few show as cards: the best one, then whoever they share a past with.
		const rank = (contact: NonNullable<typeof recommended>) =>
			contact.contactId === recommended?.contactId
				? 0
				: contact.connectionReason
					? 1
					: 2;
		const people = asRecords(result.contacts)
			.map(parseContact)
			.filter((contact) => contact !== null)
			// Only the recommended one comes with why, so it is kept.
			.map((contact) =>
				contact.contactId === recommended?.contactId ? recommended : contact,
			)
			.sort((a, b) => rank(a) - rank(b))
			.slice(0, 8);
		const { contacts, lookupsLeftToday } = await withEmails(
			people,
			usageOf(result.usage).lookupsLeftToday,
			SHOWN_CONTACTS,
			async (contactId) => {
				const looked = await callTool("find-contact-email", { contactId });
				return {
					outcome: asString(looked.outcome),
					contact: parseContact(asRecord(looked.contact)),
					...usageOf(looked.usage),
				};
			},
		);
		return {
			/** What the note is about. Null when we can't tell which posting it was. */
			job,
			outcome: asString(result.outcome),
			message: asString(result.message),
			company: asString(asRecord(result.company)?.name) ?? company ?? null,
			jobTitle: asString(result.jobTitle),
			recommended:
				contacts.find(
					({ contactId }) => contactId === recommended?.contactId,
				) ?? recommended,
			contacts,
			lookupsLeftToday,
		};
	},
});

export const findContactEmail = action({
	args: { ...caller, contactId: v.string() },
	handler: async (ctx, { secret, userId, contactId }) => {
		await requireAgent(secret);
		const callTool = await networkFor(ctx, userId);
		const result = await callTool("find-contact-email", { contactId });
		return {
			outcome: asString(result.outcome),
			message: asString(result.message),
			contact: parseContact(asRecord(result.contact)),
			...usageOf(result.usage),
		};
	},
});

/** Keeps the note on Tsenta and puts it in the chat. The person sends it. */
export const saveNote = action({
	args: {
		...caller,
		contactId: v.string(),
		channel: v.union(v.literal("email"), v.literal("linkedin")),
		subject: v.optional(v.string()),
		message: v.string(),
	},
	handler: async (ctx, { secret, userId, ...note }) => {
		await requireAgent(secret);
		const callTool = await networkFor(ctx, userId);
		const result = await callTool("save-outreach-draft", note);
		const message = asString(result.message);
		const fullName = asString(result.fullName);
		if (!message || !fullName) throw unexpected("save-outreach-draft", result);
		return {
			status: "Saved as a draft and shown to them. Nothing was sent.",
			contactId: note.contactId,
			fullName,
			companyName: asString(result.companyName),
			channel: note.channel,
			to: asString(result.to),
			subject: asString(result.subject),
			/** Tsenta may have changed it, so this is the text to go by. */
			message,
			replacedReason: asString(result.replacedReason),
			linkedinUrl: linkedinUrl(result.linkedinUrl),
		};
	},
});

/** The first name on their resume, to sign a note with. */
export const getFirstName = action({
	args: caller,
	handler: async (ctx, args) => {
		const callTool = await tsentaForAgent(ctx, args);
		const profiles = asRecords(
			(await callTool("list-resume-profiles")).items,
		);
		const resumeProfileId = asString(
			(profiles.find((profile) => profile.isDefault === true) ?? profiles.at(0))
				?.id,
		);
		if (!resumeProfileId) return null;
		const profile = await callTool("get-resume-profile", { resumeProfileId });
		const person = asRecord(asRecord(profile.data)?.personalInformation);
		return asString(person?.firstName);
	},
});

// ─── The morning brief ──────────────────────────────────────────────────────

/** What a button in the brief is about, in words for Mochi. */
function aboutBrief(
	brief: BriefContent,
	part: "prepare" | "search" | "quiet" | "reading",
	index: number,
) {
	if (part === "prepare") {
		const item = brief.prepare.at(index);
		if (!item) return null;
		const mail = `The mail it is about: read_mail with messageId ${JSON.stringify(item.messageId)}. Read it first. Then read the job with get_applied_job for ${JSON.stringify(item.company)}.`;
		switch (item.kind) {
			case "interview":
				return `${mail} Then check their profile. Tell them in one or two sentences what this interview will be about, then ask your first practice question. Ask one at a time, and give short, honest feedback on each answer.`;
			case "assessment":
				return `${mail} Then check their profile. Tell them what is asked and by when, and give them a short plan for it. Don't do the assessment for them.`;
			case "offer":
				return `${mail} Say what the offer contains and what it leaves out, then ask what matters most to them.`;
			case "reminder":
				return `${mail} Say what is due and by when, and help them get it done. If it needs something only they can do, tell them the first step.`;
			case "reply":
				return `${mail} Say what is asked, and write a reply they can copy. You can't send it. If it needs something only they know, such as a time, ask for that first.`;
		}
	}
	if (part === "search") {
		if (!brief.search) return null;
		return `Search with find_jobs for ${JSON.stringify(brief.search.focus)}, posted in the past 7 days. Check their profile too, and say which one to look at first and why.`;
	}
	if (part === "quiet") {
		const item = brief.quiet.at(index);
		if (!item) return null;
		const where = item.applicationId
			? `applicationId ${JSON.stringify(item.applicationId)}`
			: `company ${JSON.stringify(item.company)}`;
		return `They applied to ${JSON.stringify(item.role)} at ${JSON.stringify(item.company)} ${item.days} days before that brief. First look with list_mail for ${JSON.stringify(item.company)}: if the employer has answered since, tell them that instead. Otherwise call find_contacts with ${where} and role ${JSON.stringify(item.role)}, and let them choose who to write to.`;
	}
	return null;
}

/** Null when it isn't their brief, or the button is not in it. */
export const briefContext = action({
	args: {
		...caller,
		briefId: v.string(),
		part: briefPart,
		index: v.number(),
	},
	handler: async (
		ctx,
		{ secret, userId, briefId, part, index },
	): Promise<string | null> => {
		await requireAgent(secret);
		const brief: BriefContent | null = await ctx.runQuery(
			internal.briefs.contentFor,
			{ userId, id: briefId },
		);
		return brief && aboutBrief(brief, part, index);
	},
});

/** The brief that is on their home page. Null when there is none yet. */
export const readBrief = action({
	args: caller,
	handler: async (
		ctx,
		{ secret, userId },
	): Promise<{ madeOn: string; brief: BriefContent } | null> => {
		await requireAgent(secret);
		const latest: { day: string; content: BriefContent } | null =
			await ctx.runQuery(internal.briefs.latestFor, { userId });
		return latest && { madeOn: latest.day, brief: latest.content };
	},
});
