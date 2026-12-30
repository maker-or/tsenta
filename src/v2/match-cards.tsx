import { motion, useReducedMotion } from "motion/react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { useAskAgent } from "@/components/agent-prompt";
import { ApplicationAction } from "@/components/application-timeline";
import { useJobs } from "@/components/dashboard-data";
import { MatchLogo } from "@/components/job-detail-panel";
import { MochiScene } from "@/components/mochi-scene";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { type Applications, canApply } from "@/components/use-applications";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const SHOWN = 3;
/** The × that passes on a job shows on hover, which a finger can't do. */
export const SHOW_PASS_ON_TOUCH =
	"[&>[aria-label=Dismiss]]:pointer-coarse:pointer-events-auto [&>[aria-label=Dismiss]]:pointer-coarse:opacity-100";
/** How long a job says how it is going before the next match takes its place. */
const LEAVE_MS = 1_500;

// CardGroup injects the hover index into its direct children. Forward it to Card.
function MatchCard({
	arrives,
	...props
}: ComponentProps<typeof Card> & { arrives: boolean }) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			className="min-w-0"
			initial={arrives ? { opacity: 0, y: reduced ? 0 : 6 } : false}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
		>
			<Card {...props} />
		</motion.div>
	);
}

/** The best three matches. Applying or passing brings in the next one. */
export function MatchCards({ applications }: { applications: Applications }) {
	const { size } = useSizeContext();
	const jobs = useJobs();
	const askAgent = useAskAgent();
	const { apply, applyAll, pass, passed, rows, select, stateOf } = applications;
	const { selectedMatchId, showTimeline } = applications;
	const [left, setLeft] = useState<string[]>([]);
	const leaving = jobs
		.filter(({ id }) => {
			const { application, stage } = stateOf(id);
			return (
				application &&
				!["starting", "failed", "skipped"].includes(stage) &&
				!left.includes(id)
			);
		})
		.map(({ id }) => id)
		.join(" ");
	useEffect(() => {
		if (!leaving) return;
		const timer = window.setTimeout(
			() => setLeft((all) => [...all, ...leaving.split(" ")]),
			LEAVE_MS,
		);
		return () => window.clearTimeout(timer);
	}, [leaving]);
	const matches = jobs
		.filter(({ id }) => !passed.includes(id) && !left.includes(id))
		.slice(0, SHOWN);
	const available = rows
		? matches.filter(({ id }) => canApply(stateOf(id).stage))
		: [];
	// The first three are simply there. Only the ones after them arrive.
	const shown = useRef(false);
	useEffect(() => {
		shown.current = true;
	}, []);

	return (
		<section
			aria-labelledby="top-matches-heading"
			className="@container flex flex-col gap-4"
		>
			<div className="flex min-h-9 items-center justify-between">
				<h2
					id="top-matches-heading"
					className={cn(typeClass("title", size), "text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					Top Matches
				</h2>
				{/* One job has its own button. */}
				{available.length > 1 && (
					<Button
						variant="primary"
						size="default"
						onClick={() => applyAll(available.map(({ id }) => id))}
					>
						Apply to {available.length}
					</Button>
				)}
			</div>
			{matches.length ? (
				<CardGroup
					columns={SHOWN}
					border="outlined"
					separated
					className="gap-3 @max-[520px]:grid-cols-1!"
				>
					{matches.map((match) => {
						const state = stateOf(match.id);
						return (
							<MatchCard
								key={match.id}
								arrives={shown.current}
								selected={selectedMatchId === match.id}
								onClick={() =>
									select(
										selectedMatchId === match.id && !showTimeline
											? null
											: match.id,
									)
								}
								label={`${match.title} at ${match.companyName}`}
								dismissible={Boolean(rows) && canApply(state.stage)}
								onDismiss={() => pass(match)}
								className={cn(
									"h-full @max-[520px]:flex-row @max-[520px]:items-center @max-[520px]:pb-0",
									SHOW_PASS_ON_TOUCH,
								)}
							>
								<CardContent className="pt-4 @max-[520px]:py-4 @max-[520px]:pr-0">
									<MatchLogo job={match} />
								</CardContent>
								<CardHeader className="@max-[520px]:min-w-0 @max-[520px]:flex-1 @max-[520px]:px-3 @max-[520px]:pt-0">
									<CardTitle>{match.title}</CardTitle>
									<CardDescription className={typeClass("body", size)}>
										<span className="block truncate">{match.companyName}</span>
										{match.location && (
											<span className="block truncate">{match.location}</span>
										)}
									</CardDescription>
								</CardHeader>
								{/* Applying starts from the open job. Here it only says how that is going. */}
								{rows && !canApply(state.stage) && (
									<CardFooter className="mt-auto @max-[520px]:mt-0 @max-[520px]:pt-0">
										<ApplicationAction
											state={state}
											onPress={() => apply(match.id)}
										/>
									</CardFooter>
								)}
							</MatchCard>
						);
					})}
				</CardGroup>
			) : (
				<MochiScene
					kind="done"
					action="Find more jobs"
					onAction={() => askAgent("Find me more jobs, beyond my top matches")}
				/>
			)}
		</section>
	);
}
