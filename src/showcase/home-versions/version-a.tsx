import { AccountLine } from "@/components/account-line";
import { useAskAgent } from "@/components/agent-prompt";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard, useJobs } from "@/components/dashboard-data";
import { JobDetailPanel } from "@/components/job-detail-panel";
import { JobSearchComposer } from "@/components/job-search-composer";
import { MonthlySummary } from "@/components/monthly-summary";

import { SidebarTrigger } from "@/components/ui/sidebar";
import {
	jobFromApplication,
	needsPerson,
	useApplications,
} from "@/components/use-applications";
import {
	JobFilters,
	useJobFilters,
} from "@/showcase/home-versions/job-filters";
import { JobList } from "@/showcase/home-versions/job-list";
import { LISTED_JOBS } from "@/showcase/home-versions/jobs";
import { MatchCards } from "@/showcase/home-versions/match-cards";
import { useSuggestions } from "@/showcase/home-versions/suggestions";

/** Top matches, then a search through all jobs. Mochi has a panel on the right. */
export function VersionA() {
	const applications = useApplications();
	const jobs = useJobs();
	const { balance } = useDashboard();
	const { filters, setFilters, found } = useJobFilters(LISTED_JOBS);
	const ask = useAskAgent();
	const { selectedMatchId, rows, open } = applications;
	const selected =
		[...jobs, ...LISTED_JOBS].find(({ id }) => id === selectedMatchId) ??
		jobFromApplication(
			rows?.find(
				({ jobId }) => selectedMatchId !== null && jobId === selectedMatchId,
			),
		);
	const suggestions = useSuggestions(applications);
	const composer = (
		<JobSearchComposer
			placeholder="Ask Mochi anything"
			suggestions={suggestions}
			onSubmit={ask}
		/>
	);

	return (
		<div className="flex flex-1">
			<div className="min-w-0 flex-1 px-6 pt-1.5 pb-16">
				<div className="flex min-h-11 items-center justify-between">
					<SidebarTrigger className="-ml-3 size-11 md:hidden [&_svg]:size-6!" />
					{balance.status === "ready" && balance.data !== null && (
						<CoinBadge count={balance.data} className="md:hidden" />
					)}
				</div>
				<div className="mx-auto flex w-full max-w-[640px] flex-col gap-16 pt-[38px]">
					<MonthlySummary
						applications={applications}
						// There is no list of applications here, so it opens the next one.
						onAttention={() => {
							const next = rows?.find(
								({ stage, jobId }) => jobId && needsPerson(stage),
							);
							if (next?.jobId) open(next.jobId);
						}}
					/>
					{/* Too narrow for the panel. */}
					<div className="lg:hidden">{composer}</div>
					<MatchCards applications={applications} />
					<div className="flex flex-col gap-6">
						<JobFilters
							jobs={LISTED_JOBS}
							filters={filters}
							onChange={setFilters}
						/>
						<JobList
							// Another search starts at the top again.
							key={JSON.stringify(filters)}
							jobs={found}
							applications={applications}
						/>
					</div>
					<AccountLine />
				</div>
			</div>

			{/* An open job lies over Mochi, in the same place, so the middle never moves. */}
			<div className="contents lg:grid lg:w-[380px] lg:shrink-0 lg:[&>*]:col-start-1 lg:[&>*]:row-start-1">
				<aside
					aria-label="Mochi"
					inert={Boolean(selected)}
					className="sticky top-0 h-dvh px-6 pt-20 pb-6 max-lg:hidden"
				>
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-y-0 left-0 w-px"
						style={{
							background:
								"linear-gradient(180deg, transparent 0%, transparent 14%, var(--border) 48%, transparent 82%, transparent 100%)",
						}}
					/>
					{composer}
				</aside>
				<JobDetailPanel match={selected ?? null} applications={applications} />
			</div>
		</div>
	);
}
