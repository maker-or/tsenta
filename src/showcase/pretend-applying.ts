import type { JobMatch } from "@/components/dashboard-data";
import type { Application } from "@/components/use-applications";
import type { Named } from "@/showcase/entry";
import { type Answers, failure, wait } from "@/showcase/pretend-backend";
import { applicationTo, jobs, resumes } from "@/showcase/samples";
import { readForm } from "../../convex/lib/employerForm";
import { questionsFor } from "../../convex/lib/profileQuestions";
import {
	filledForm,
	JOBS,
	PERSONAL_INFORMATION,
} from "../../convex/lib/sandbox/data";

const PRESS_MS = 900;
const WORK_MS = 5_000;

/** What can come of pressing a button. */
export const PRESSES: Record<"works" | "fails" | "changed" | "lost", Named> = {
	works: [
		"Nothing pressed yet",
		"The buttons are there, and work when you press one.",
	],
	fails: [
		"It fails",
		"Tsenta couldn’t do it. You see an error and can press again.",
	],
	changed: [
		"Something changed",
		"It was changed on Tsenta after you opened it, so you’re asked to look again before you say yes.",
	],
	lost: [
		"We can’t check it",
		"Your press went through, but Tsenta stopped answering before we could see what came of it.",
	],
};
/** The usual one waits for a press. The rest show what came of one straight away. */
export const pressing = (...buttons: string[]) => ({
	key: "press" as const,
	ask: "When you press",
	buttons,
	// What else can come of a press looks the same after any button, so only Resume review
	// has it.
	options: {
		works: PRESSES.works,
		fails: PRESSES.fails,
		changed: PRESSES.changed,
	},
});
export const FORMS: Record<"questions" | "file" | "ready", Named> = {
	questions: [
		"Has questions",
		"The employer asks things Tsenta couldn’t answer, so you do.",
	],
	file: [
		"Needs a file",
		"The employer wants a file. This app can’t upload one, so you add it on Tsenta.",
	],
	ready: [
		"Ready to send",
		"Everything is answered. You only check it and send it.",
	],
};
export const DETAILS: Record<"none" | "some" | "unknown", Named> = {
	none: ["None", "Your profile has everything."],
	some: [
		"A few",
		"A few answers are missing, and you can give them right here.",
	],
	unknown: [
		"Only on Tsenta",
		"What is missing can’t be answered in this app. You add it on Tsenta.",
	],
};

type Settings = {
	/** Where a job's application is already. It stays there until a press. */
	at?: { jobId: string; stage: Application["stage"] };
	/** Or several at once, newest first. */
	already?: Application[];
	/** Jobs besides the samples that can be applied to. */
	moreJobs?: JobMatch[];
	start?: "works" | "closed" | "unsupported" | "coins" | "other";
	details?: keyof typeof DETAILS;
	form?: keyof typeof FORMS;
	press?: keyof typeof PRESSES;
};

function formFor(kind: keyof typeof FORMS) {
	const fields = filledForm(
		{ ...JOBS[0], scenario: kind === "questions" ? "questions" : "review" },
		{ ...PERSONAL_INFORMATION, phone: "+1 415 555 0134" },
		{ isAuthorizedToWork: true, needsSponsorship: false },
	);
	if (kind === "file") {
		fields.push({
			fieldId: "references",
			label:
				"Please upload a file containing 2–3 professional or academic references, if available:",
			kind: "file",
			value: null,
			required: true,
			editable: true,
		});
	}
	const { editable, fixed, blocked } = readForm({
		fields,
		editableFieldIds: fields
			.filter((field) => field.editable)
			.map((field) => field.fieldId),
		requiredUnanswered: [],
	});
	return { fields: editable.map(({ field }) => field), fixed, blocked };
}

const MISSING = {
	none: questionsFor([], false),
	some: questionsFor(
		[
			{ field: "personalInformation.address" },
			{ field: "personalInformation.zipCode" },
			{ field: "workPreferences.expectedAnnualSalary" },
		],
		true,
	),
	unknown: questionsFor(
		[{ field: "license", label: "Driving licence number" }],
		false,
	),
};

/** Applying from start to end, as the server does it, with nothing sent anywhere. */
export function pretendApplying({
	at,
	already = [],
	moreJobs = [],
	start = "works",
	details = "none",
	form = "questions",
	press = "works",
}: Settings = {}): Answers {
	// Anything but the usual is there to be seen, not waited for.
	const pressMs = press === "works" ? PRESS_MS : 0;
	const startMs = start === "works" ? PRESS_MS : 0;
	let rows = already;
	let missing = MISSING[details];
	let listIsDown = false;
	const jobOf = (applicationId: string) =>
		applicationId.replace("application-", "");

	function move(jobId: string, stage: Application["stage"]) {
		const job = [...jobs, ...moreJobs].find(({ id }) => id === jobId);
		if (!job) {
			rows = rows.map((row) => (row.jobId === jobId ? { ...row, stage } : row));
			return;
		}
		rows = [
			applicationTo(job, stage),
			...rows.filter((row) => row.jobId !== jobId),
		];
	}
	const underWay = new Map<string, number>();
	/** Tsenta works on it for a while, then it is somewhere else. */
	function work(
		jobId: string,
		during: Application["stage"],
		after: Application["stage"],
	) {
		window.clearTimeout(underWay.get(jobId));
		move(jobId, during);
		underWay.set(
			jobId,
			window.setTimeout(() => move(jobId, after), WORK_MS),
		);
	}
	async function pressed() {
		await wait(pressMs);
		if (press === "fails") {
			throw failure("tsenta", "Tsenta couldn’t do that. Try again.");
		}
		if (press === "changed") {
			throw failure(
				"changed",
				"This changed since you opened it. Check it again.",
			);
		}
		listIsDown = press === "lost";
	}
	if (at) move(at.jobId, at.stage);

	return {
		// A new list each time, as from a server: that is how the app sees a change.
		async list() {
			if (listIsDown) {
				// Down for this one check, so Check again has something to find.
				listIsDown = false;
				throw failure("unavailable", "Tsenta isn’t answering. Try again.");
			}
			return { applications: [...rows], refused: [] };
		},
		balance: () => 25 - rows.length,
		missingDetails: () => missing,
		async saveDetails({ group }) {
			await wait(pressMs);
			if (press === "fails") {
				throw failure("tsenta", "Tsenta couldn’t save that. Try again.");
			}
			missing = {
				...missing,
				groups: missing.groups.filter(({ id }) => id !== group),
			};
			return null;
		},
		async start({ jobId }) {
			await wait(startMs);
			if (start === "closed") {
				throw failure("job_closed", "This posting is closed.");
			}
			if (start === "unsupported") {
				throw failure(
					"site_unsupported",
					"Tsenta does not support this application system yet.",
				);
			}
			if (start === "other") {
				throw failure("tsenta", "Tsenta couldn’t do this. Try again.");
			}
			if (start === "coins") {
				throw failure("out_of_coins", "You’re out of coins.");
			}
			work(jobId, "tailoring", "resume");
			return null;
		},
		resume: () => ({ resume: resumes.some(), seen: "", approvingSends: "no" }),
		async approveResume({ applicationId }) {
			await pressed();
			work(jobOf(applicationId), "filling", "form");
			return null;
		},
		async redoResume({ applicationId }) {
			await pressed();
			work(jobOf(applicationId), "tailoring", "resume");
			return null;
		},
		async useOwnResume({ applicationId }) {
			await pressed();
			work(jobOf(applicationId), "filling", "form");
			return null;
		},
		form: () => ({ ...formFor(form), seen: "" }),
		async submit({ applicationId }) {
			await pressed();
			work(jobOf(applicationId), "sending", "sent");
			return null;
		},
		async stop({ applicationId }) {
			await pressed();
			window.clearTimeout(underWay.get(jobOf(applicationId)));
			move(jobOf(applicationId), "skipped");
			return null;
		},
		failure: () => ({
			never: null,
			refunded: true,
			canReapply: true,
		}),
	};
}
