import { useEffect, useRef, useState } from "react";
import { useJobs } from "@/components/dashboard-data";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { TopMatches } from "@/components/top-matches";
import { useApplications } from "@/components/use-applications";
import {
	applyingTopics,
	defineEntry,
	type Named,
	type StageState,
	stageOf,
} from "@/showcase/entry";
import { ANY_BUTTON, isResult, usePress } from "@/showcase/press";
import {
	DETAILS,
	FORMS,
	type PRESSES,
	pressing,
	pretendApplying,
} from "@/showcase/pretend-applying";
import { PretendBackend } from "@/showcase/pretend-backend";
import { jobs } from "@/showcase/samples";

const REASONS: Record<"other" | "closed" | "unsupported" | "coins", Named> = {
	other: [
		"Something went wrong",
		"It failed on Tsenta’s side for no clear reason. You can try again.",
	],
	closed: ["The job is closed", "The employer stopped taking applications."],
	unsupported: [
		"Tsenta doesn’t support the site",
		"The employer uses a website Tsenta can’t apply on.",
	],
	coins: [
		"Out of coins",
		"Each application costs a coin, and you have none left.",
	],
};

type PanelValues = {
	state: StageState;
	missing: keyof typeof DETAILS;
	form: keyof typeof FORMS;
	press: keyof typeof PRESSES;
	reason: keyof typeof REASONS;
};

const [job] = jobs;
/** Before there is an application, only pressing Apply gets it there. */
const PRESSED = ["details", "problem"];

/** Top Matches with the panel beside it, as on the home screen. */
function HomeWithPanel({ state }: { state: StageState }) {
	const applications = useApplications();
	const matches = useJobs();
	const { rows, select, open, apply, selectedMatchId } = applications;
	// In the app a job leaves the list once it has an application. Here the panel is
	// what to look at, so the list stays as it is.
	const list = {
		...applications,
		stateOf: (id: string) => ({
			...applications.stateOf(id),
			application: undefined,
		}),
	};
	const opened = useRef(false);
	useEffect(() => {
		if (!rows || opened.current) return;
		opened.current = true;
		const stage = stageOf(state);
		if (stage === "none") select(job.id);
		else if (PRESSED.includes(stage ?? "")) apply(job.id);
		else open(job.id);
	});
	return (
		<div className="flex min-h-dvh">
			<div className="min-w-0 flex-1 px-6 pt-14 pb-16">
				<div className="mx-auto w-full max-w-[640px]">
					<TopMatches
						applications={list}
						browsing={false}
						onBrowse={() => {}}
					/>
				</div>
			</div>
			<JobDetailPanel
				match={matches.find(({ id }) => id === selectedMatchId) ?? null}
				applications={applications}
			/>
		</div>
	);
}

export const sidePanel = defineEntry<PanelValues>({
	id: "side-panel",
	name: "Side panel",
	widths: { desktop: 1100, phone: 390 },
	heights: { desktop: 760, phone: 780 },
	// Skipped looks like Not applied yet.
	topics: applyingTopics("skipped"),
	start: {
		state: "at-none",
		missing: "none",
		form: "questions",
		press: "works",
		reason: "other",
	},
	details({ state }) {
		switch (stageOf(state)) {
			case "details":
				return [
					{
						key: "missing",
						ask: "What is missing?",
						options: { some: DETAILS.some, unknown: DETAILS.unknown },
					},
				];
			case "form":
				return [
					{ key: "form", ask: "The form", options: FORMS },
					pressing("Apply", "Skip this job"),
				];
			case "problem":
				return [{ key: "reason", ask: "Why not?", options: REASONS }];
			default:
				return [];
		}
	},
	Demo({ values }) {
		const root = useRef<HTMLDivElement>(null);
		usePress(root, isResult(values.press) ? [ANY_BUTTON] : []);
		const [answers] = useState(() => {
			const stage = stageOf(values.state);
			return {
				...pretendApplying({
					at:
						!stage || stage === "none" || PRESSED.includes(stage)
							? undefined
							: {
									jobId: job.id,
									stage: stage as "resume",
								},
					start: stage === "problem" ? values.reason : "works",
					details: values.missing,
					form: values.form,
					press: values.press,
				}),
				jobDescription: () =>
					"Build and look after the parts of the product people use every day.\n\nYou will work with design and backend, and own what you ship.",
			};
		});
		return (
			<PretendBackend
				answers={answers}
				dashboard={{
					jobs: {
						status: "ready",
						data: {
							items: jobs,
							emptyMessage: "",
							needsResume: false,
							allDecided: false,
						},
					},
				}}
			>
				<div ref={root}>
					<HomeWithPanel state={values.state} />
				</div>
			</PretendBackend>
		);
	},
});
