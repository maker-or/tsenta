import { useState } from "react";
import { useAskAgent } from "@/components/agent-prompt";
import { ApplicationAction } from "@/components/application-timeline";
import type { JobMatch } from "@/components/dashboard-data";
import { JobSubtitle, MatchLogo } from "@/components/job-detail-panel";
import { MochiScene } from "@/components/mochi-scene";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { type Applications, canApply } from "@/components/use-applications";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";
import { SHOW_PASS_ON_TOUCH } from "@/showcase/home-versions/match-cards";

/** How many show at first, and how many more each time they ask. */
const SHOWN = 4;

/** The jobs a search found, in rows like the top matches. */
export function JobList({
	jobs,
	applications,
}: {
	jobs: JobMatch[];
	applications: Applications;
}) {
	const { size } = useSizeContext();
	const askAgent = useAskAgent();
	const [end, setEnd] = useState(SHOWN);
	const { apply, pass, passed, rows, select, selectedMatchId, stateOf } =
		applications;
	const left = jobs.filter(({ id }) => !passed.includes(id));

	if (!left.length) {
		return (
			<MochiScene
				kind="waiting"
				text="No jobs fit this search"
				action="Find more jobs"
				onAction={() => askAgent("Find me more jobs")}
			/>
		);
	}
	return (
		<section aria-label="Jobs" className="@container flex flex-col gap-3">
			<CardGroup orientation="inline">
				{left.slice(0, end).map((job) => (
					<Card
						key={job.id}
						selected={selectedMatchId === job.id}
						onClick={() => select(selectedMatchId === job.id ? null : job.id)}
						label={`${job.title} at ${job.companyName}`}
						dismissible={Boolean(rows) && canApply(stateOf(job.id).stage)}
						onDismiss={() => pass(job)}
						className={cn("pl-2.5", SHOW_PASS_ON_TOUCH)}
					>
						<MatchLogo job={job} />
						<CardHeader>
							<CardTitle className="min-w-0 max-w-full whitespace-nowrap">
								{job.title}
							</CardTitle>
							<CardDescription
								className={cn(typeClass("body", size), "md:truncate")}
							>
								<JobSubtitle job={job} />
							</CardDescription>
						</CardHeader>
						{rows && !canApply(stateOf(job.id).stage) && (
							<CardFooter className="pr-2.5">
								<ApplicationAction
									state={stateOf(job.id)}
									onPress={() => apply(job.id)}
								/>
							</CardFooter>
						)}
					</Card>
				))}
			</CardGroup>
			{left.length > end && (
				<Button
					variant="ghost"
					size="compact"
					className="self-center"
					onClick={() => setEnd(end + SHOWN)}
				>
					Show more
				</Button>
			)}
		</section>
	);
}
