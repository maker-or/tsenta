import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useApplications } from "@/components/application-timeline";
import { CoinBadge } from "@/components/coin-badge";
import { HireMeState } from "@/components/hire-me-state";
import { JOBS, JobDetailPanel } from "@/components/job-detail-panel";
import { JobSearchComposer } from "@/components/job-search-composer";
import { MonthlySummary } from "@/components/monthly-summary";
import { TopMatches } from "@/components/top-matches";
import { TsentaLogo } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
} from "@/components/ui/sidebar";
import { UpgradeCreditsCard } from "@/components/upgrade-credits-card";
import { YourApplicationsSection } from "@/components/your-applications-section";
import { type IconName, useIcons } from "@/lib/icon-context";

export const Route = createFileRoute("/")({ component: Home });

const NAV_ITEMS: readonly { label: string; icon: IconName }[] = [
	{ label: "Dashboard", icon: "home" },
	{ label: "Browse jobs", icon: "search" },
	{ label: "Auto Apply", icon: "rocket" },
	{ label: "Tracker", icon: "square-library" },
	{ label: "Networking", icon: "users" },
	{ label: "Profile", icon: "user" },
	{ label: "Interview", icon: "message-circle" },
];

function Home() {
	const icons = useIcons();
	const [activeNav, setActiveNav] = useState("Dashboard");
	const applications = useApplications();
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
		JOBS.find((match) => match.id === selectedMatchId) ?? null;

	const browsing = activeNav === "Browse jobs";
	const isPlaceholder = activeNav !== "Dashboard" && !browsing;
	function navigate(label: string) {
		setActiveNav(label);
		select(null);
		window.scrollTo(0, 0);
	}

	return (
		<SidebarProvider>
			<Sidebar bordered={false} className="bg-surface-1">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 right-0 w-px"
					style={{
						background:
							"linear-gradient(180deg, transparent 0%, transparent 36%, var(--border) 50%, transparent 64%, transparent 100%)",
					}}
				/>
				<SidebarHeader className="px-4 pt-1.5 pb-2">
					<TsentaLogo className="h-11 self-start" />
				</SidebarHeader>
				<SidebarContent>
					<SidebarGroup className="pt-8">
						<SidebarGroupContent>
							<SidebarMenu>
								{NAV_ITEMS.map(({ label, icon }) => (
									<SidebarMenuItem key={label}>
										<SidebarMenuButton
											icon={icons[icon]}
											isActive={activeNav === label}
											onClick={() => navigate(label)}
										>
											{label}
										</SidebarMenuButton>
									</SidebarMenuItem>
								))}
							</SidebarMenu>
						</SidebarGroupContent>
					</SidebarGroup>
				</SidebarContent>
				<SidebarFooter className="p-4">
					<UpgradeCreditsCard count={25} />
				</SidebarFooter>
			</Sidebar>

			<SidebarInset className="bg-surface-1">
				<main className="flex flex-1">
					<div className="min-w-0 flex-1 pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pr-[calc(1.5rem+env(safe-area-inset-right,0px))] pb-[calc(4rem+env(safe-area-inset-bottom,0px))] pl-[calc(1.5rem+env(safe-area-inset-left,0px))]">
						<div className="flex justify-end">
							{(browsing || isPlaceholder) && (
								<Button
									className="mr-auto md:hidden"
									size="compact"
									variant="ghost"
									leadingIcon={icons["arrow-left"]}
									onClick={() => navigate("Dashboard")}
								>
									Dashboard
								</Button>
							)}
							<CoinBadge count={25} />
						</div>

						{isPlaceholder ? (
							<div className="mx-auto w-full max-w-[640px]">
								<HireMeState
									tab={activeNav}
									onBack={() => navigate("Dashboard")}
								/>
							</div>
						) : (
							<div className="mx-auto flex w-full max-w-[640px] flex-col gap-12 pt-[38px]">
								{!browsing && (
									<>
										<MonthlySummary />
										<JobSearchComposer />
									</>
								)}
								<TopMatches
									applications={applications}
									browsing={browsing}
									onBrowse={() => navigate("Browse jobs")}
								/>

								{!browsing && <YourApplicationsSection />}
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
				</main>
			</SidebarInset>
		</SidebarProvider>
	);
}
