import { useRef, useState } from "react";
import { ResumeReview } from "@/components/application-review";
import { useApplications } from "@/components/use-applications";
import { defineEntry, Finished } from "@/showcase/entry";
import { ANY_BUTTON, isResult, usePress } from "@/showcase/press";
import { PRESSES } from "@/showcase/pretend-applying";
import {
	type Answers,
	failure,
	never,
	PretendBackend,
	wait,
} from "@/showcase/pretend-backend";
import { applicationTo, jobs, resumes } from "@/showcase/samples";

const [job] = jobs;
const waiting = applicationTo(job, "resume");

type Settings = {
	state: "some" | "none" | "loading" | "error";
	approvingSends: "no" | "yes";
	afterPressing: keyof typeof PRESSES;
	settingsChanged: boolean;
};

function answersFor(settings: Settings): Answers {
	let row = { ...waiting, settingsChanged: settings.settingsChanged };
	let listIsDown = false;
	async function press(stage: "resume" | "form" | "sent" | "skipped") {
		// Anything but the usual is there to be seen, not waited for.
		await wait(isResult(settings.afterPressing) ? 0 : 900);
		if (settings.afterPressing === "fails") {
			throw failure("tsenta", "Tsenta couldn’t do that. Try again.");
		}
		if (settings.afterPressing === "changed") {
			throw failure(
				"changed",
				"Your resume changed since you opened it. Check it again.",
			);
		}
		listIsDown = settings.afterPressing === "lost";
		row = { ...row, stage };
	}
	return {
		async list() {
			if (listIsDown) {
				// Down for this one check, so Check again has something to find.
				listIsDown = false;
				throw failure("unavailable", "Tsenta isn’t answering. Try again.");
			}
			return { applications: [row], refused: [] };
		},
		balance: () => 24,
		async resume() {
			if (settings.state === "loading") return never();
			if (settings.state === "error") {
				throw failure("tsenta", "Your resume didn’t load.");
			}
			return {
				resume: resumes[settings.state](),
				seen: "",
				approvingSends: settings.approvingSends,
			};
		},
		approveResume: async () => {
			await press(settings.approvingSends === "no" ? "form" : "sent");
			return null;
		},
		redoResume: async () => {
			await press("resume");
			return null;
		},
		useOwnResume: async () => {
			await press("form");
			return null;
		},
		stop: async () => {
			await press("skipped");
			return null;
		},
	};
}

function Review({ restart }: { restart: () => void }) {
	const applications = useApplications();
	const { stage } = applications.stateOf(job.id);
	if (stage !== "resume" && stage !== "none") {
		return (
			<Finished restart={restart}>
				{stage === "skipped"
					? "Skipped. In the app, this closes."
					: "Approved. In the app, this closes and the application goes on."}
			</Finished>
		);
	}
	return (
		<ResumeReview
			job={job}
			applicationId={waiting.id}
			applications={applications}
		/>
	);
}

export const resumeReview = defineEntry<Settings>({
	id: "resume-review",
	name: "Resume review",
	widths: { desktop: 332, phone: 327 },
	topics: [
		{
			name: "The resume",
			states: {
				some: [
					"Some changes",
					"Tsenta changed a few parts of your resume for this job.",
				],
				none: ["No changes", "Your resume already fits, so it stays as it is."],
				loading: ["Loading", "Your new resume is on its way."],
				error: [
					"Didn’t load",
					"We couldn’t get your new resume, so you can try again.",
				],
			},
		},
	],
	start: {
		state: "some",
		approvingSends: "no",
		afterPressing: "works",
		settingsChanged: false,
	},
	details: ({ state, approvingSends }) =>
		// The buttons do the same under a resume with no changes.
		state !== "some"
			? []
			: [
					{
						key: "approvingSends",
						ask: "Does approving send it?",
						options: {
							no: [
								"No, the form comes next",
								"Approving only moves on to the form. You check that too before anything is sent.",
							],
							yes: [
								"Yes",
								"This employer’s form can’t pause for you, so approving sends the application.",
							],
						},
					},
					{
						key: "afterPressing",
						ask: "When you press",
						buttons: [
							approvingSends === "no" ? "Approve" : "Approve and send",
							"Change it",
							"Skip this job",
						],
						options: PRESSES,
					},
					{
						key: "settingsChanged",
						label: "We changed a setting",
						means:
							"We turned on “review before sending” in your Tsenta settings, and tell you so here.",
					},
				],
	Demo({ values, restart }) {
		const [answers] = useState(() => answersFor(values));
		const root = useRef<HTMLDivElement>(null);
		usePress(root, isResult(values.afterPressing) ? [ANY_BUTTON] : []);
		return (
			// As tall as the side panel leaves it, so a long resume scrolls.
			<div
				ref={root}
				className="max-h-[640px] overflow-y-auto overscroll-contain pr-1"
			>
				<PretendBackend answers={answers}>
					<Review restart={restart} />
				</PretendBackend>
			</div>
		);
	},
});
