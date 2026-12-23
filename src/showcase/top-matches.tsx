import { useState } from "react";
import type { Dashboard } from "@/components/dashboard-data";
import { TopMatches } from "@/components/top-matches";
import {
	type Applications,
	useApplications,
} from "@/components/use-applications";
import { defineEntry } from "@/showcase/entry";
import { pretendApplying } from "@/showcase/pretend-applying";
import { PretendBackend, wait } from "@/showcase/pretend-backend";
import { jobs as allJobs, longJob } from "@/showcase/samples";

function Section({
	allPassed,
	startsBrowsing,
}: {
	allPassed: boolean;
	startsBrowsing: boolean;
}) {
	const [browsing, setBrowsing] = useState(startsBrowsing);
	const real = useApplications();
	const applications: Applications = {
		...real,
		passed: allPassed ? allJobs.map(({ id }) => id) : real.passed,
	};
	return (
		<TopMatches
			applications={applications}
			browsing={browsing}
			onBrowse={() => setBrowsing(true)}
		/>
	);
}

type MatchValues = {
	state: "ready" | "loading" | "error" | "empty" | "passed" | "noResume";
	longText: boolean;
	browseJobs: boolean;
};

export const topMatches = defineEntry<MatchValues>({
	id: "top-matches",
	name: "Top Matches",
	widths: { desktop: 640, phone: 342 },
	topics: [
		{
			name: "The list",
			states: {
				ready: ["Loaded", "The jobs that fit you best."],
				loading: ["Loading", "The jobs are on their way."],
				error: [
					"Didn’t load",
					"We couldn’t get your jobs, so you can try again.",
				],
			},
		},
		{
			name: "Nothing to show",
			states: {
				passed: [
					"Been through them all",
					"You applied to or passed on every job in the list.",
				],
				empty: ["No matches yet", "Tsenta found no jobs for you this week."],
				noResume: [
					"No resume",
					"Tsenta needs your resume before it can find jobs for you.",
				],
			},
		},
	],
	start: { state: "ready", longText: false, browseJobs: false },
	longText: ({ state }) => state === "ready",
	details: ({ state }) =>
		state === "ready"
			? [
					{
						key: "browseJobs",
						label: "On Browse jobs",
						means:
							"The same list on the Browse jobs tab, where you see all jobs and not just the best few.",
					},
				]
			: [],
	Demo({ values }) {
		const [answers] = useState(() => pretendApplying());
		const [first, ...rest] = allJobs.slice(0, 6);
		// Trying again works here.
		const [state, setState] = useState(values.state);
		const parts: Record<string, Dashboard["jobs"]> = {
			loading: { status: "loading" },
			error: { status: "error", message: "This didn’t load. Try again." },
			empty: {
				status: "ready",
				data: {
					items: [],
					emptyMessage: "No new matches this week.",
					needsResume: false,
					allDecided: false,
				},
			},
			noResume: {
				status: "ready",
				data: {
					items: [],
					emptyMessage: "",
					needsResume: true,
					allDecided: false,
				},
			},
		};
		return (
			<PretendBackend
				answers={answers}
				dashboard={{
					async reload() {
						setState("loading");
						await wait(1_200);
						setState("ready");
					},
					jobs: parts[state] ?? {
						status: "ready",
						data: {
							items: [values.longText ? longJob(first) : first, ...rest],
							emptyMessage: "No new matches this week.",
							needsResume: false,
							allDecided: false,
						},
					},
				}}
			>
				<Section
					allPassed={values.state === "passed"}
					startsBrowsing={values.browseJobs}
				/>
			</PretendBackend>
		);
	},
});
