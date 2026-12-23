import { useEffect } from "react";
import { AccountLine } from "@/components/account-line";
import type { HomeTab } from "@/components/app-sidebar";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { JobSearchComposer } from "@/components/job-search-composer";
import { MochiScene } from "@/components/mochi-scene";
import { MonthlySummary } from "@/components/monthly-summary";
import { TopMatches } from "@/components/top-matches";
import { Button } from "@/components/ui/button";
import {
	jobFromApplication,
	useApplications,
} from "@/components/use-applications";
import { YourApplicationsSection } from "@/components/your-applications-section";
import { useIcons } from "@/lib/icon-context";

/** The dashboard and Browse jobs. Null is the dashboard. */
export function Home({
	tab,
	onTab,
	onAsk,
}: {
	tab: HomeTab | null;
	onTab: (tab: HomeTab | null) => void;
	onAsk: (prompt: string) => void;
}) {
	const icons = useIcons();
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

	const browsing = tab === "Browse jobs";
	// biome-ignore lint/correctness/useExhaustiveDependencies: closes the open job when the tab changes.
	useEffect(() => {
		select(null);
		window.scrollTo(0, 0);
	}, [tab]);

	return (
		<div className="flex flex-1">
			<div className="min-w-0 flex-1 pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[calc(1.5rem+env(safe-area-inset-right,0px))] pb-[calc(4rem+env(safe-area-inset-bottom,0px))] pl-[calc(1.5rem+env(safe-area-inset-left,0px))]">
				<div className="flex min-h-11 justify-end">
					{browsing && (
						<Button
							className="mr-auto md:hidden"
							size="compact"
							variant="ghost"
							leadingIcon={icons["arrow-left"]}
							onClick={() => onTab(null)}
						>
							Dashboard
						</Button>
					)}
					{coins !== null && <CoinBadge count={coins} />}
				</div>

				<div className="mx-auto flex w-full max-w-[640px] flex-col gap-12 pt-[38px]">
					{!browsing && (
						<>
							<MonthlySummary applications={applications} />
							<JobSearchComposer onSubmit={onAsk} />
						</>
					)}
					{tsentaIsDown ? (
						<div className="flex justify-center py-6">
							<MochiScene
								kind="lost"
								action="Try again"
								onAction={() => Promise.all([reload(), applications.refresh()])}
							/>
						</div>
					) : (
						<TopMatches
							applications={applications}
							browsing={browsing}
							onBrowse={() => onTab("Browse jobs")}
						/>
					)}
					{!browsing && !(tsentaIsDown && !applications.rows) && (
						<YourApplicationsSection applications={applications} />
					)}
					<AccountLine />
				</div>
			</div>

			<JobDetailPanel match={selectedMatch} applications={applications} />
		</div>
	);
}
