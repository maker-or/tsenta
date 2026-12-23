import { useState } from "react";
import {
	ApplicationAction,
	ApplicationStatus,
} from "@/components/application-timeline";
import { OpenFolioIllustration } from "@/components/empty-state-illustrations";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
	type Applications,
	needsPerson,
	stateOfRow,
} from "@/components/use-applications";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

const SHOWN = 5;

const HEADING = "your-applications-heading";

/** Brings the list into view. What needs them is at its top. */
export function showYourApplications() {
	const heading = document.getElementById(HEADING);
	if (!heading) return;
	const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	heading.focus({ preventScroll: true });
	heading.scrollIntoView({
		behavior: still ? "instant" : "smooth",
		block: "start",
	});
}

export function YourApplicationsSection({
	applications,
}: {
	applications: Applications;
}) {
	const { size } = useSizeContext();
	const { rows, listError, refresh, open } = applications;
	const [showAll, setShowAll] = useState(false);
	// What waits for them comes first. The rest stays newest first.
	const sorted =
		rows &&
		[...rows].sort(
			(a, b) => Number(needsPerson(b.stage)) - Number(needsPerson(a.stage)),
		);

	return (
		<section aria-labelledby={HEADING} className="flex flex-col gap-3">
			<h2
				id={HEADING}
				tabIndex={-1}
				className={cn(
					typeClass("title", size),
					"scroll-mt-6 text-foreground outline-none",
				)}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				Your applications
			</h2>

			{!rows && !listError && (
				<div aria-busy="true" className="flex flex-col gap-2 py-3">
					<span className="sr-only">Loading applications</span>
					<Skeleton className="h-4 w-1/2" />
					<Skeleton className="h-3.5 w-1/3" />
				</div>
			)}
			{!rows && listError && (
				<LoadError message={listError} onRetry={refresh} />
			)}
			{sorted && sorted.length > 0 && (
				<CardGroup orientation="inline">
					{(showAll ? sorted : sorted.slice(0, SHOWN)).map((application) => (
						<Card
							key={application.id}
							className="px-2.5"
							{...(application.jobId && {
								onClick: () => open(application.jobId as string),
								label: `${application.title ?? "Untitled role"} at ${application.companyName ?? "unknown company"}`,
							})}
						>
							<CardHeader>
								<CardTitle className="min-w-0 max-w-full whitespace-nowrap">
									{application.title ?? "Untitled role"}
								</CardTitle>
								<CardDescription
									className={cn(typeClass("body", size), "truncate")}
								>
									{application.companyName}
								</CardDescription>
							</CardHeader>
							<CardFooter>
								{application.jobId && needsPerson(application.stage) ? (
									<ApplicationAction
										state={stateOfRow(application)}
										onPress={() => open(application.jobId as string)}
									/>
								) : (
									<ApplicationStatus state={stateOfRow(application)} />
								)}
							</CardFooter>
						</Card>
					))}
				</CardGroup>
			)}
			{rows && !showAll && rows.length > SHOWN && (
				<Button
					variant="ghost"
					size="compact"
					className="self-center"
					onClick={() => setShowAll(true)}
				>
					Show more
				</Button>
			)}
			{rows?.length === 0 && (
				<div className="flex flex-col items-center justify-center gap-1.5 px-6 py-8 text-center">
					<OpenFolioIllustration className="h-[116px] w-[155px] text-foreground" />
					<p
						className={cn(typeClass("subtitle", size), "text-foreground")}
						style={{ fontVariationSettings: fontWeights.semibold }}
					>
						No applications yet
					</p>
					<p className={cn(typeClass("body", size), "text-muted-foreground")}>
						Applications you submit or track will appear here.
					</p>
				</div>
			)}
		</section>
	);
}
