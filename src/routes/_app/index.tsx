import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { AccountLine } from "@/components/account-line";
import { useAskAgent } from "@/components/agent-prompt";
import { asHomeTab, type HomeTab } from "@/components/app-sidebar";
import { useApplications } from "@/components/application-timeline";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { HireMeState } from "@/components/hire-me-state";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { JobSearchComposer } from "@/components/job-search-composer";
import { MonthlySummary } from "@/components/monthly-summary";
import { TopMatches } from "@/components/top-matches";
import { Button } from "@/components/ui/button";
import { YourApplicationsSection } from "@/components/your-applications-section";
import { useIcons } from "@/lib/icon-context";

export const Route = createFileRoute("/_app/")({
	validateSearch: (search): { tab?: HomeTab } => {
		const tab = asHomeTab(search.tab);
		return tab ? { tab } : {};
	},
	component: Home,
});

function Home() {
	const icons = useIcons();
	const navigate = Route.useNavigate();
	const askAgent = useAskAgent();
	const activeNav = Route.useSearch().tab ?? "Dashboard";
	const applications = useApplications();
	const jobs = useJobs();
	const { balance } = useDashboard();
	const coins = balance.status === "ready" ? balance.data : null;
	const {
		selectedMatchId,
		showTimeline,
		progress,
		apply,
		select,
		review,
		passed,
	} = applications;
	const selectedMatch =
		jobs.find((match) => match.id === selectedMatchId) ?? null;

	const browsing = activeNav === "Browse jobs";
	const isPlaceholder = activeNav !== "Dashboard" && !browsing;
	// biome-ignore lint/correctness/useExhaustiveDependencies: closes the open job when the tab changes.
	useEffect(() => {
		select(null);
		window.scrollTo(0, 0);
	}, [activeNav]);

	return (
		<div className="flex flex-1">
			<div className="min-w-0 flex-1 pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[calc(1.5rem+env(safe-area-inset-right,0px))] pb-[calc(4rem+env(safe-area-inset-bottom,0px))] pl-[calc(1.5rem+env(safe-area-inset-left,0px))]">
				<div className="flex min-h-11 justify-end">
					{(browsing || isPlaceholder) && (
						<Button
							className="mr-auto md:hidden"
							size="compact"
							variant="ghost"
							leadingIcon={icons["arrow-left"]}
							onClick={() => navigate({ search: {} })}
						>
							Dashboard
						</Button>
					)}
					{coins !== null && <CoinBadge count={coins} />}
				</div>

				{isPlaceholder ? (
					<div className="mx-auto w-full max-w-[640px]">
						<HireMeState
							tab={activeNav}
							onBack={() => navigate({ search: {} })}
						/>
					</div>
				) : (
					<div className="mx-auto flex w-full max-w-[640px] flex-col gap-12 pt-[38px]">
						{!browsing && (
							<>
								<MonthlySummary />
								<JobSearchComposer onSubmit={askAgent} />
							</>
						)}
						<TopMatches
							applications={applications}
							browsing={browsing}
							onBrowse={() => navigate({ search: { tab: "Browse jobs" } })}
						/>

						{!browsing && <YourApplicationsSection />}
						<AccountLine />
					</div>
				)}
			</div>

			<JobDetailPanel
				match={selectedMatch}
				progress={progress}
				passed={passed}
				review={review}
				onSelect={select}
				showTimeline={showTimeline}
				onApply={apply}
				onBack={() => select(selectedMatchId)}
				onClose={() => select(null)}
			/>
		</div>
	);
}
