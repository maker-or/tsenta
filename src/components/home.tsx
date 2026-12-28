import { usePostHog } from "@posthog/react";
import { useContext, useEffect } from "react";
import { AccountLine } from "@/components/account-line";
import type { HomeTab } from "@/components/app-sidebar";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { HireMeState } from "@/components/hire-me-state";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { JobSearchComposer } from "@/components/job-search-composer";
import { MochiScene } from "@/components/mochi-scene";
import { MonthlySummary } from "@/components/monthly-summary";
import { ProfileTab } from "@/components/profile-tab";
import { SessionContext } from "@/components/session";
import { TopMatches } from "@/components/top-matches";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
	jobFromApplication,
	useApplications,
} from "@/components/use-applications";
import {
	showYourApplications,
	YourApplicationsSection,
} from "@/components/your-applications-section";

/** The dashboard, Profile, and the tabs nobody has built yet. Null is the dashboard. */
export function Home({
	brief,
	tab,
	onTab,
	onAsk,
}: {
	/** On a phone there is no sidebar for it. */
	brief?: React.ReactNode;
	tab: HomeTab | null;
	onTab: (tab: HomeTab | null) => void;
	onAsk: (prompt: string) => void;
}) {
	const posthog = usePostHog();
	// The components page has no token: its made-up actions aren't counted.
	const token = useContext(SessionContext)?.token;
	const applications = useApplications();
	const jobs = useJobs();
	const { balance, jobs: jobsPart, reload } = useDashboard();
	// One picture says it for the whole page.
	const tsentaIsDown = jobsPart.status === "error" && jobsPart.unreachable;
	const coins = balance.status === "ready" ? balance.data : null;
	const { selectedMatchId, select } = applications;
	const selectedMatch =
		jobs.find((match) => match.id === selectedMatchId) ??
		jobFromApplication(
			applications.rows?.find(
				(row) => selectedMatchId !== null && row.jobId === selectedMatchId,
			),
		);

	// biome-ignore lint/correctness/useExhaustiveDependencies: closes the open job when the tab changes.
	useEffect(() => {
		select(null);
		window.scrollTo(0, 0);
	}, [tab]);

	if (tab === "Profile") {
		return (
			<div className="flex-1">
				<ProfileTab onBack={() => onTab(null)} />
			</div>
		);
	}

	if (tab) {
		return (
			<div className="flex-1">
				<HireMeState tab={tab} onBack={() => onTab(null)} />
			</div>
		);
	}

	return (
		<div className="flex flex-1">
			<div className="min-w-0 flex-1 pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[calc(1.5rem+env(safe-area-inset-right,0px))] pb-[calc(4rem+env(safe-area-inset-bottom,0px))] pl-[calc(1.5rem+env(safe-area-inset-left,0px))]">
				<div className="flex min-h-11 items-center">
					{/* On a phone the sidebar is a drawer, and this is the way in. */}
					<SidebarTrigger className="mr-1 -ml-3 size-11 md:hidden [&_svg]:size-6!" />
					<div className="flex-1" />
					{/* Beside the sidebar, which has it, this would say it twice. */}
					{coins !== null && <CoinBadge count={coins} className="md:hidden" />}
				</div>

				<div className="mx-auto flex w-full max-w-[640px] flex-col gap-12 pt-[38px]">
					{brief && (
						<div className="-mt-5 -mb-2 empty:hidden md:hidden">{brief}</div>
					)}
					<div data-tour="summary">
						<MonthlySummary
							applications={applications}
							onAttention={showYourApplications}
						/>
					</div>
					<div data-tour="composer">
						<JobSearchComposer
							onSubmit={(prompt) => {
								if (token) posthog.capture("job_search_submitted");
								onAsk(prompt);
							}}
						/>
					</div>
					{tsentaIsDown ? (
						<div className="flex justify-center py-6">
							<MochiScene
								kind="lost"
								action="Try again"
								onAction={() => Promise.all([reload(), applications.refresh()])}
							/>
						</div>
					) : (
						<div data-tour="matches">
							<TopMatches applications={applications} />
						</div>
					)}
					{!(tsentaIsDown && !applications.rows) && (
						<YourApplicationsSection applications={applications} />
					)}
					<AccountLine />
				</div>
			</div>

			<JobDetailPanel match={selectedMatch} applications={applications} />
		</div>
	);
}
