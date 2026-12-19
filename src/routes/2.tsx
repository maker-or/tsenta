import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useApplications } from "@/components/application-timeline";
import { CoinBadge } from "@/components/coin-badge";
import { fluidDuotoneIcons } from "@/components/duotone-icons";
import { JOBS, JobDetailPanel } from "@/components/job-detail-panel";
import { MonthlySummary } from "@/components/monthly-summary";
import { TopMatches } from "@/components/top-matches";
import { TsentaLogo } from "@/components/tsenta-logo";
import { InputMessage } from "@/components/ui/input-message";
import { Tabs, TabsItem } from "@/components/ui/tabs";
import { UpgradeCreditsCard } from "@/components/upgrade-credits-card";
import { YourApplicationsSection } from "@/components/your-applications-section";
import { Elevated } from "@/lib/elevated";

import { type IconName, IconProvider, useIcons } from "@/lib/icon-context";
import { useShape } from "@/lib/shape-context";

import { cn } from "@/lib/utils";

export const Route = createFileRoute("/2")({ component: HomeTwo });

const NAV_ITEMS: readonly { label: string; icon: IconName }[] = [
	{ label: "Dashboard", icon: "home" },
	{ label: "Browse jobs", icon: "search" },
	{ label: "Auto Apply", icon: "rocket" },
	{ label: "Tracker", icon: "square-library" },
	{ label: "Networking", icon: "users" },
	{ label: "Profile", icon: "user" },
	{ label: "Interview", icon: "message-circle" },
];

function TabNav({
	selectedTab,
	onSelect,
}: {
	selectedTab: number;
	onSelect: (tab: number) => void;
}) {
	const icons = useIcons();

	return (
		<Tabs selectedIndex={selectedTab} onSelect={onSelect} activeLabel>
			{NAV_ITEMS.map(({ label, icon }, index) => (
				<TabsItem key={label} index={index} icon={icons[icon]} label={label} />
			))}
		</Tabs>
	);
}

function HomeTwo() {
	const shape = useShape();
	const [prompt, setPrompt] = useState("");
	const [promptHistory, setPromptHistory] = useState<string[]>([]);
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

	const [selectedTab, setSelectedTab] = useState(0);
	const browsing = NAV_ITEMS[selectedTab]?.label === "Browse jobs";
	function navigate(tab: number) {
		setSelectedTab(tab);
		select(null);
		window.scrollTo(0, 0);
	}
	const handleSend = (value: string) => {
		setPromptHistory((prev) => [...prev, value]);
		setPrompt("");
	};

	return (
		<main className="flex min-h-dvh bg-surface-1">
			<div className="min-w-0 flex-1 px-6 pb-16">
				<header className="flex flex-wrap items-center justify-between gap-3 pt-1.5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
					<TsentaLogo className="order-1 h-11 md:justify-self-start" />
					<div className="order-3 flex w-full justify-center md:order-2 md:w-auto">
						<IconProvider icons={fluidDuotoneIcons}>
							<Elevated
								offset={2}
								shadowLevel={2}
								className={cn("inline-flex max-w-full p-1", shape.container)}
							>
								<TabNav selectedTab={selectedTab} onSelect={navigate} />
							</Elevated>
						</IconProvider>
					</div>
					<CoinBadge
						count={25}
						className="order-2 md:order-3 md:justify-self-end"
					/>
				</header>

				<div className="mx-auto flex w-full max-w-[640px] flex-col gap-12 pt-12">
					{!browsing && (
						<>
							<MonthlySummary />

							<InputMessage
								value={prompt}
								onValueChange={setPrompt}
								onSend={handleSend}
								history={promptHistory}
								minRows={2}
								maxRows={8}
								placeholder=""
								textareaProps={{ className: "px-3 py-2" }}
								style={{ boxShadow: "none" }}
								className={cn(
									"min-h-[136px] justify-between rounded-[28px] border-2 border-neutral-400/70 bg-transparent p-2.5 shadow-none transition-[border-color] duration-80",
									"hover:border-neutral-400 focus-within:border-neutral-500",
									"dark:border-neutral-600 dark:hover:border-neutral-500 dark:focus-within:border-neutral-400",
									"[&_button]:h-9 [&_button]:w-[54px] [&_button]:rounded-full",
									"[&_button:disabled]:!opacity-100 [&_button:disabled>span:first-child]:![--btn-bg:var(--color-neutral-400)]",
									"dark:[&_button:disabled>span:first-child]:![--btn-bg:var(--color-neutral-600)]",
								)}
							/>
						</>
					)}
					<TopMatches
						applications={applications}
						browsing={browsing}
						onBrowse={() =>
							navigate(
								NAV_ITEMS.findIndex((item) => item.label === "Browse jobs"),
							)
						}
					/>

					{!browsing && <YourApplicationsSection />}
				</div>

				<div
					className={cn(
						"mx-auto mt-10 w-full max-w-[640px]",
						selectedMatch
							? "min-[1580px]:fixed min-[1580px]:bottom-4 min-[1580px]:left-6 min-[1580px]:z-20 min-[1580px]:mt-0 min-[1580px]:w-[224px]"
							: "min-[1160px]:fixed min-[1160px]:bottom-4 min-[1160px]:left-6 min-[1160px]:z-20 min-[1160px]:mt-0 min-[1160px]:w-[224px]",
					)}
				>
					<UpgradeCreditsCard count={25} className="max-w-[224px]" />
				</div>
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
	);
}
