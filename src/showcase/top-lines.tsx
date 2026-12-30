import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { Dashboard } from "@/components/dashboard-data";
import { MonthlySummary } from "@/components/monthly-summary";
import { needsPerson, useApplications } from "@/components/use-applications";
import { defineEntry, type Named } from "@/showcase/entry";
import { pretendApplying } from "@/showcase/pretend-applying";
import { PretendBackend, wait } from "@/showcase/pretend-backend";
import { olderApplications } from "@/showcase/samples";

const STATES: Record<
	"usual" | "attention" | "new" | "loading" | "error",
	Named
> = {
	usual: [
		"Usual numbers",
		"What someone who has been applying for a while sees.",
	],
	attention: [
		"Some need you",
		"Applications are waiting for you. Pressing it goes to Your applications, where they are at the top.",
	],
	new: ["Nothing sent yet", "A new person who hasn’t applied to anything."],
	loading: ["Loading", "The numbers are on their way."],
	error: [
		"Didn’t load",
		"We couldn’t get the numbers, so none are shown. You can try again.",
	],
};
type State = keyof typeof STATES;

/** The last 12 months, as the server counts them. */
export function monthsOf(state: State) {
	const now = new Date();
	return Array.from({ length: 12 }, (_, index) => {
		const month = new Date(
			Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1),
		)
			.toISOString()
			.slice(0, 7);
		if (state === "new") {
			return { month, applications: 0, responses: 0, interviews: 0 };
		}
		return {
			month,
			applications: 6 + ((index * 7) % 17),
			responses: 2 + (index % 5),
			interviews: index % 4,
		};
	});
}

/** On the home page it scrolls down. Here that list is a component of its own. */
function Lines() {
	const navigate = useNavigate();
	return (
		<MonthlySummary
			applications={useApplications()}
			onAttention={() =>
				navigate({
					to: "/components",
					search: { show: "your-applications" },
					replace: true,
				})
			}
		/>
	);
}

export const topLines = defineEntry<{ state: State }>({
	id: "top-lines",
	name: "Top lines",
	widths: { desktop: 640, phone: 342 },
	topics: [{ name: "The numbers", states: STATES }],
	start: { state: "usual" },
	Demo({ values: { state } }) {
		const [answers] = useState(() =>
			pretendApplying({
				already:
					state === "new"
						? []
						: state === "attention"
							? olderApplications
							: olderApplications.filter(({ stage }) => !needsPerson(stage)),
			}),
		);
		const [months, setMonths] = useState((): Dashboard["months"] =>
			state === "loading"
				? { status: "loading" }
				: state === "error"
					? { status: "error", message: "This didn’t load. Try again." }
					: { status: "ready", data: monthsOf(state) },
		);
		return (
			<PretendBackend
				answers={answers}
				dashboard={{
					months,
					// Trying again works here.
					async reload() {
						setMonths({ status: "loading" });
						await wait(1_200);
						setMonths({ status: "ready", data: monthsOf("usual") });
					},
				}}
			>
				<Lines />
			</PretendBackend>
		);
	},
});
