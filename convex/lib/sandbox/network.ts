// Made-up mail, tracked applications and contacts for the sandbox. Nobody here is
// real, and every address is on example.com. The shapes were checked against real
// replies, and so was the daily allowance. Not seen for real yet: "daily_limit",
// "company_not_found", an email that can't be found, and warm intros.
import { JOBS, type SandboxJob } from "./data";

const DAY_MS = 86_400_000;
export const NETWORK_LIMIT = 10;

/** Applied to outside this app's sandbox, so there is no application to open. */
export const HISTORY = [
	{ companyName: "Brightwater Labs", title: "Frontend Engineer", daysAgo: 9, status: "INTERVIEWING" },
	{ companyName: "Copperline", title: "Software Engineer", daysAgo: 6, status: "APPLIED" },
	{ companyName: "Harborlight Health", title: "Frontend Engineer", daysAgo: 12, status: "APPLIED" },
	{ companyName: "Tallow & Reed", title: "UI Engineer", daysAgo: 14, status: "APPLIED" },
	{ companyName: "Fernway Maps", title: "Product Engineer", daysAgo: 16, status: "APPLIED" },
	{ companyName: "Quillstone", title: "Design Engineer", daysAgo: 23, status: "APPLIED" },
	{ companyName: "Osprey Transit", title: "Frontend Engineer", daysAgo: 31, status: "APPLIED" },
];

/** The postings behind them, so there is something to read about each. */
const POSTINGS: Record<
	string,
	Pick<SandboxJob, "about" | "work" | "needs" | "skillTags">
> = {
	"Brightwater Labs": {
		about: "Brightwater Labs makes water quality monitoring software for cities.",
		work: [
			"Build the live map that operators watch during an incident",
			"Make large sensor charts fast and easy to read",
		],
		needs: ["3+ years with React and TypeScript", "Experience with data-heavy screens"],
		skillTags: ["React", "TypeScript", "Data visualization"],
	},
	Copperline: {
		about: "Copperline makes ordering software for independent hardware stores.",
		work: ["Build search and ordering screens", "Work on the API behind them"],
		needs: ["React and Node.js", "Care for loading, error and keyboard states"],
		skillTags: ["React", "Node.js", "Accessibility"],
	},
	"Harborlight Health": {
		about: "Harborlight Health makes the patient portal used by 40 community hospitals.",
		work: [
			"Rebuild the appointment and test result screens",
			"Bring the whole portal up to WCAG AA",
		],
		needs: ["React and TypeScript", "Hands-on accessibility work"],
		skillTags: ["React", "TypeScript", "Accessibility"],
	},
	"Tallow & Reed": {
		about: "Tallow & Reed sells handmade candles online.",
		work: ["Look after the shop’s design system"],
		needs: ["Strong CSS", "Experience with a design system"],
		skillTags: ["CSS", "Design systems"],
	},
	"Fernway Maps": {
		about: "Fernway Maps makes offline trail maps for hikers and rangers.",
		work: [
			"Ship the trip planner from first sketch to release",
			"Keep maps quick on old phones",
		],
		needs: ["React", "Comfort owning a feature from start to end"],
		skillTags: ["React", "Maps", "Performance"],
	},
	Quillstone: {
		about: "Quillstone makes a writing tool for small newsrooms.",
		work: ["Design and build the editor’s comments and suggestions"],
		needs: ["Design and front-end code in equal parts"],
		skillTags: ["React", "Prototyping", "Design systems"],
	},
	"Osprey Transit": {
		about: "Osprey Transit runs live arrival screens for bus networks.",
		work: ["Build the arrival screens riders see at every stop"],
		needs: ["React and TypeScript", "Experience with live data"],
		skillTags: ["React", "TypeScript", "Real-time data"],
	},
};

export const PAST_JOBS: SandboxJob[] = HISTORY.map((row) => ({
	id: `sandbox-past-${slug(row.companyName)}`,
	scenario: "closed",
	title: row.title,
	companyName: row.companyName,
	company: { type: "growth_startup", size: "51-200" },
	city: "Remote, US",
	workplaceType: "REMOTE",
	jobType: "MID_LEVEL",
	seniorityLevel: "MID_LEVEL",
	matchScore: 85,
	daysAgo: row.daysAgo + 3,
	salary: [135000, 170000],
	yearsOfExperienceMin: 3,
	sponsorship: null,
	...POSTINGS[row.companyName],
}));

export const historyRow = (row: (typeof HISTORY)[number], now: number) => ({
	id: `sandbox-tracked-${slug(row.companyName)}`,
	companyName: row.companyName,
	positionTitle: row.title,
	status: row.status,
	dateApplied: new Date(now - row.daysAgo * DAY_MS).toISOString(),
	notes: null,
});

function slug(name: string) {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

/** "Thursday, December 24" a number of days from now, where the person lives. */
const dayFrom = (now: number, days: number) =>
	new Date(now + days * DAY_MS).toLocaleDateString("en-US", {
		weekday: "long",
		month: "long",
		day: "numeric",
		timeZone: "America/Los_Angeles",
	});

export function mailbox(now: number) {
	const mail = [
		{
			id: "sandbox-mail-interview",
			company: "Brightwater Labs",
			from: "dana.whitlock@brightwater.example.com",
			fromName: "Dana Whitlock, Brightwater Labs",
			subject: "Your interview with Brightwater Labs",
			category: "INTERVIEW",
			needsReply: false,
			hoursAgo: 15,
			body: `Hi Sam,\n\nThanks for the good first chat. Your next interview is on ${dayFrom(now, 1)} at 3:00 PM Pacific, by video. It is 45 minutes with Theo Marsh, who leads the frontend team.\n\nTheo will ask you to walk through one project you built and the trade-offs you made. There is no live coding.\n\nDana`,
		},
		{
			id: "sandbox-mail-assessment",
			company: "Copperline",
			from: "hiring@copperline.example.com",
			fromName: "Copperline Hiring",
			subject: "Your take-home exercise",
			category: "ASSESSMENT",
			needsReply: false,
			hoursAgo: 30,
			body: `Hi Sam,\n\nHere is the next step for Software Engineer. Please build a small searchable list in React. We expect it to take about two hours. Send it back by ${dayFrom(now, 4)}.\n\nWe look at how you handle loading, errors and keyboard use.\n\nCopperline Hiring`,
		},
		{
			id: "sandbox-mail-rejection",
			company: "Tallow & Reed",
			from: "people@tallowreed.example.com",
			fromName: "Tallow & Reed",
			subject: "Your application to Tallow & Reed",
			category: "REJECTION",
			needsReply: false,
			hoursAgo: 70,
			body: "Hi Sam,\n\nThank you for applying for UI Engineer. We will not be moving forward this time.\n\nTallow & Reed",
		},
		// Too old for the brief: they may have sent it by now.
		{
			id: "sandbox-mail-details",
			company: "Quillmark",
			from: "talent@quillmark.example.com",
			fromName: "Quillmark Talent",
			subject: "Please fill in your details",
			category: "RECRUITER_MESSAGE",
			needsReply: true,
			hoursAgo: 5 * 24,
			body: "Hi Sam,\n\nThanks for your interest in Quillmark. Please reply with your notice period and the city you live in, so we can take the next step.\n\nQuillmark Talent",
		},
		{
			id: "sandbox-mail-receipt",
			company: "Fernway Maps",
			from: "no-reply@fernway.example.com",
			fromName: "Fernway Maps",
			subject: "We received your application",
			category: "ACKNOWLEDGMENT",
			needsReply: false,
			hoursAgo: 16 * 24,
			body: "Thanks for applying for Product Engineer at Fernway Maps. We will be in touch.",
		},
	];
	return mail.map(({ hoursAgo, company, ...message }) => ({
		...message,
		application: { companyName: company },
		direction: "INBOUND",
		threadId: `thread-${message.id}`,
		threadMessageCount: 1,
		read: false,
		hasAttachments: false,
		snippet: message.body.replace(/\s+/g, " ").slice(0, 140),
		receivedAt: new Date(now - hoursAgo * 3_600_000).toISOString(),
	}));
}

/** The company as the sandbox knows it, by name or website. */
export function companyNamed(text: string) {
	const wanted = slug(text.replace(/\.(com|io|co|example\.com)$/i, ""));
	return [
		...HISTORY.map((row) => row.companyName),
		...JOBS.map((job) => job.companyName),
	].find((name) => slug(name) === wanted);
}

export function contactsAt(companyName: string) {
	const key = slug(companyName);
	const person = (
		who: string,
		title: string,
		kind: string,
		connectionReason: string | null,
		canEmail: boolean,
	) => ({
		contactId: `sandbox-${key}-${slug(who)}`,
		fullName: who,
		title,
		kind,
		connectionReason,
		companyName,
		linkedinUrl: `https://www.linkedin.com/in/example-${slug(who)}`,
		canEmail,
	});
	// One company where no email can be verified, so the LinkedIn way is seen too.
	const canEmail = key !== "fernway-maps";
	return [
		person(
			"Priya Raman",
			"Senior Frontend Engineer",
			"warm_intro",
			"You both worked at Harbor Labs",
			canEmail,
		),
		person("Marcus Bell", "Engineering Manager", "hiring_manager", null, canEmail),
		person("Elena Voss", "Technical Recruiter", "recruiter", null, true),
	];
}

export function contactById(contactId: string) {
	const companies = new Set([
		...HISTORY.map((row) => row.companyName),
		...JOBS.map((job) => job.companyName),
	]);
	return [...companies]
		.flatMap(contactsAt)
		.find((contact) => contact.contactId === contactId);
}

export const emailOf = (contact: ReturnType<typeof contactsAt>[number]) =>
	contact.canEmail
		? `${contact.fullName.toLowerCase().replace(" ", ".")}@${slug(contact.companyName)}.example.com`
		: null;
