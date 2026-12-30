import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { BriefCard } from "@/components/brief-card";
import { TsentaLogo } from "@/components/tsenta-logo";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { LISTED_JOBS } from "@/showcase/home-versions/jobs";
import { FULL } from "@/showcase/morning-brief";
import { pretendApplying } from "@/showcase/pretend-applying";
import { PretendBackend } from "@/showcase/pretend-backend";
import { jobs, olderApplications } from "@/showcase/samples";
import { monthsOf } from "@/showcase/top-lines";

/** Made-up data for a version of the home screen. */
export function HomeData({ children }: { children: ReactNode }) {
	const [answers] = useState(() => ({
		...pretendApplying({
			already: olderApplications,
			moreJobs: LISTED_JOBS,
		}),
		jobDescription: () =>
			"Build and look after the parts of the product people use every day.\n\nYou will work with design and backend, and own what you ship.",
	}));
	const [months] = useState(() => monthsOf("usual"));
	return (
		<PretendBackend
			answers={answers}
			dashboard={{
				months: { status: "ready", data: months },
				jobs: {
					status: "ready",
					data: {
						items: jobs.slice(0, 6),
						emptyMessage: "No new matches this week.",
						needsResume: false,
						allDecided: false,
					},
				},
			}}
		>
			{children}
		</PretendBackend>
	);
}

/** The app around a version of the home screen: the sidebar, and made-up data. */
export function HomeShell({ children }: { children: ReactNode }) {
	return (
		<HomeData>
			<SidebarProvider>
				<AppSidebar
					logo={<TsentaLogo className="h-11 self-start" />}
					brief={
						<BriefCard
							brief={{
								id: "pretend",
								day: "2025-12-23",
								sandbox: true,
								content: FULL,
							}}
							fullScreen
							onAsk={({ text }) =>
								toast("In the app, Mochi starts on this right away.", {
									description: text,
								})
							}
						/>
					}
				/>
				<SidebarInset className="bg-surface-1">{children}</SidebarInset>
			</SidebarProvider>
		</HomeData>
	);
}
