import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import {
	ApplicationButton,
	type ApplicationReview,
	ApplicationTimeline,
	CompletedMark,
	finishedStep,
} from "@/components/application-timeline";
import { FlameMark, NotionMark, PurpleMark } from "@/components/company-marks";
import {
	BriefcaseDuotone,
	LevelDuotone,
	MapPinDuotone,
} from "@/components/duotone-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

export interface JobMatch {
	Mark: typeof PurpleMark;
	profileMatch: number;
	id: string;
	title: string;
	location: string;
	companyType: string;
	companySize: string;
	jobType: string;
	level: string;
	workMode: string;
	summary: string;
	responsibilities: readonly string[];
	requirements: readonly string[];
}

const DEFAULT_JD = {
	summary:
		"We are looking for a Senior Visual Designer to shape the visual language across our core product surfaces, brand campaigns, and design system. You will partner closely with product designers, engineers, and marketing leads to turn complex workflows into clear, expressive interfaces.",
	responsibilities: [
		"Lead visual direction for key product launches, marketing pages, and editorial storytelling.",
		"Evolve our typography, color, iconography, and motion standards across web and mobile.",
		"Produce high-fidelity mockups, interactive prototypes, and art-directed product visuals.",
		"Collaborate with engineering in design reviews to maintain craft down to the final pixel.",
	],
	requirements: [
		"5+ years of experience in visual, brand, or product design with a strong portfolio.",
		"Deep command of layout, typography, grid systems, and contemporary UI craft.",
		"Fluency in Figma and comfort working alongside design systems and component libraries.",
		"Clear written and verbal communication when presenting creative rationale.",
	],
} as const;

const initialMatches: readonly JobMatch[] = [
	{
		id: "match-1",
		profileMatch: 20,
		Mark: PurpleMark,
		title: "Senior Visual Designer",
		location: "Chennai, IN",
		companyType: "Private",
		companySize: "10,001+",
		jobType: "Fulltime",
		level: "Experienced",
		workMode: "Hybrid",
		...DEFAULT_JD,
	},
	{
		id: "match-2",
		profileMatch: 54,
		Mark: FlameMark,
		title: "Product Designer",
		location: "Bengaluru, IN",
		companyType: "Private",
		companySize: "10,001+",
		jobType: "Fulltime",
		level: "Experienced",
		workMode: "Hybrid",
		...DEFAULT_JD,
	},
	{
		id: "match-3",
		profileMatch: 79,
		Mark: NotionMark,
		title: "Brand Designer",
		location: "Mumbai, IN",
		companyType: "Private",
		companySize: "10,001+",
		jobType: "Fulltime",
		level: "Experienced",
		workMode: "Hybrid",
		...DEFAULT_JD,
	},
];

export const JOBS: readonly JobMatch[] = [
	...initialMatches,
	{
		...initialMatches[0],
		id: "match-4",
		title: "Visual Designer",
		location: "Hyderabad, IN",
		profileMatch: 84,
	},
	{
		...initialMatches[1],
		id: "match-5",
		title: "Design Systems Designer",
		location: "Pune, IN",
		profileMatch: 72,
	},
	{
		...initialMatches[2],
		id: "match-6",
		title: "Product Illustrator",
		location: "Delhi, IN",
		profileMatch: 63,
	},
	{
		...initialMatches[0],
		id: "match-7",
		title: "Brand Designer",
		location: "Bengaluru, IN",
		profileMatch: 81,
	},
	{
		...initialMatches[1],
		id: "match-8",
		title: "Interaction Designer",
		location: "Mumbai, IN",
		profileMatch: 68,
	},
	{
		...initialMatches[2],
		id: "match-9",
		title: "Senior Product Designer",
		location: "Chennai, IN",
		profileMatch: 89,
	},
];

export function MatchLogo({
	job,
	className,
}: {
	job: JobMatch;
	className?: string;
}) {
	const score = job.profileMatch;
	return (
		<span
			role="img"
			aria-label={`${score}% profile match`}
			className={cn(
				"relative grid size-12 shrink-0 place-items-center",
				className,
				score >= 75
					? "text-green-500"
					: score >= 50
						? "text-yellow-500"
						: "text-red-500",
			)}
		>
			<svg
				aria-hidden="true"
				className="absolute inset-0 size-full -rotate-90"
				viewBox="0 0 40 40"
				fill="none"
			>
				<g stroke="currentColor" strokeLinecap="round" strokeWidth="4.5">
					<circle cx="20" cy="20" r="17.5" strokeOpacity={0.2} />
					{score > 0 && (
						<circle
							cx="20"
							cy="20"
							r="17.5"
							pathLength="100"
							strokeDasharray={`${score} 100`}
						/>
					)}
				</g>
			</svg>
			<job.Mark className="h-[44%] w-auto text-foreground/75" />
		</span>
	);
}

function LinkedInSquareIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 16 16"
			fill="none"
			className={className}
			aria-hidden="true"
		>
			<rect
				x="2"
				y="2"
				width="12"
				height="12"
				rx="2.5"
				stroke="currentColor"
				strokeWidth="1.4"
			/>
			<circle cx="5.4" cy="5.6" r="0.8" fill="currentColor" />
			<path
				d="M5.4 7.4v4.1M8 11.5V7.4m0 1.4c.3-.8 1-1.4 1.9-1.4 1 0 1.6.7 1.6 1.8v2.3"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

interface JobDetailPanelProps {
	match: JobMatch | null;
	progress: Record<string, number>;
	passed: string[];
	review: ApplicationReview;
	onSelect: (id: string) => void;
	showTimeline: boolean;
	onBack: () => void;
	onApply: (id: string) => void;
	onClose: () => void;
}

export function JobDetailPanel({
	match,
	passed,
	progress,
	review,
	onSelect,
	showTimeline,
	onBack,
	onApply,
	onClose,
}: JobDetailPanelProps) {
	const { size } = useSizeContext();
	const icons = useIcons();
	const reduceMotion = useReducedMotion() ?? false;
	const GlobeIcon = icons.globe;
	const BackIcon = icons["arrow-left"];
	const CloseIcon = icons.x;
	const step = match ? progress[match.id] : undefined;
	const isApplied = step === finishedStep;

	useEffect(() => {
		if (!match) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (
				e.key === "Escape" &&
				!e.defaultPrevented &&
				!(e.target instanceof Element && e.target.closest('[role="dialog"]'))
			)
				onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [match, onClose]);

	return (
		<AnimatePresence>
			{match && (
				<>
					<motion.div
						key="job-panel-backdrop"
						aria-hidden="true"
						onClick={onClose}
						className="fixed inset-0 z-[calc(var(--z-overlay)-2)] bg-black/30 lg:hidden"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0, transition: spring.moderate.exit }}
						transition={spring.moderate}
					/>
					<motion.aside
						key="job-panel"
						aria-label={match.title}
						className={cn(
							"fixed inset-y-0 right-0 z-[calc(var(--z-overlay)-1)] flex w-[380px] max-w-[calc(100vw-24px)] flex-col bg-surface-1 pt-[calc(1rem+env(safe-area-inset-top,0px))] pr-[calc(1.5rem+env(safe-area-inset-right,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pl-6 shadow-surface-4",
							"lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:shrink-0 lg:shadow-none",
						)}
						initial={{ x: reduceMotion ? 0 : 28, opacity: 0 }}
						animate={{ x: 0, opacity: 1 }}
						exit={{
							x: reduceMotion ? 0 : 28,
							opacity: 0,
							transition: spring.moderate.exit,
						}}
						transition={spring.moderate}
					>
						<div
							aria-hidden="true"
							className="pointer-events-none absolute inset-y-0 left-0 w-px"
							style={{
								background:
									"linear-gradient(180deg, transparent 0%, transparent 14%, var(--border) 48%, transparent 82%, transparent 100%)",
							}}
						/>

						<div className="mb-3 flex shrink-0 justify-end">
							{showTimeline && (
								<Button
									size="icon-compact"
									variant="ghost"
									aria-label="Back to job details"
									onClick={onBack}
									className="-ml-1.5 mr-auto"
								>
									<BackIcon size={15} strokeWidth={1.6} />
								</Button>
							)}
							<Button
								size="icon-compact"
								variant="ghost"
								type="button"
								onClick={onClose}
								aria-label="Close job details"
								className="-mr-1.5 flex size-7 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors duration-80 hover:bg-hover hover:text-foreground active:bg-active active:text-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
							>
								<CloseIcon size={15} strokeWidth={1.6} />
							</Button>
						</div>

						<div
							key={match.id + String(showTimeline)}
							className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1"
						>
							<div className="flex min-w-0 items-center gap-3.5">
								<MatchLogo job={match} className="size-14" />
								<div className="min-w-0">
									<h2
										className={cn(
											typeClass("title", size),
											"truncate text-foreground",
										)}
										style={{ fontVariationSettings: fontWeights.semibold }}
									>
										{match.title}
									</h2>
									<p
										className={cn(
											typeClass("body", size),
											"truncate text-muted-foreground",
										)}
									>
										{match.location}
									</p>
								</div>
							</div>

							{showTimeline && step !== undefined ? (
								<AnimatePresence initial={false} mode="wait">
									{isApplied ? (
										<ApplicationSuccess
											key="success"
											match={match}
											salary={review.salary}
											suggestions={JOBS.filter(
												(job) =>
													job.id !== match.id &&
													!passed.includes(job.id) &&
													progress[job.id] === undefined,
											).slice(0, 2)}
											onSelect={onSelect}
											onApply={onApply}
										/>
									) : (
										<ApplicationTimeline
											key="activity"
											step={step}
											review={review}
										/>
									)}
								</AnimatePresence>
							) : (
								<>
									<div className="mt-5 flex flex-wrap items-center gap-2">
										<Badge
											variant="solid"
											color="gray"
											className="text-muted-foreground"
										>
											{match.companyType}
										</Badge>
										<Badge
											variant="solid"
											color="gray"
											className="text-muted-foreground"
										>
											{match.companySize}
										</Badge>
										<Badge
											variant="solid"
											color="gray"
											aria-label="Company website"
											className="px-2 text-muted-foreground"
										>
											<GlobeIcon size={14} strokeWidth={1.6} />
										</Badge>
										<Badge
											variant="solid"
											color="gray"
											aria-label="Company LinkedIn"
											className="px-2 text-muted-foreground"
										>
											<LinkedInSquareIcon className="size-3.5" />
										</Badge>
									</div>

									<dl
										className={cn(
											typeClass("subtitle", size),
											"mt-7 grid grid-cols-[112px_1fr] items-center gap-x-4 gap-y-3",
										)}
									>
										<dt className="flex items-center gap-2 text-muted-foreground">
											<BriefcaseDuotone size={15} className="shrink-0" />
											<span>Type</span>
										</dt>
										<dd className="text-foreground">{match.jobType}</dd>

										<dt className="flex items-center gap-2 text-muted-foreground">
											<LevelDuotone size={15} className="shrink-0" />
											<span>Level</span>
										</dt>
										<dd className="text-foreground">{match.level}</dd>

										<dt className="flex items-center gap-2 text-muted-foreground">
											<MapPinDuotone size={15} className="shrink-0" />
											<span>Location</span>
										</dt>
										<dd className="text-foreground">{match.workMode}</dd>
									</dl>

									<div className="mt-7 flex flex-col gap-5 border-t border-border/60 pt-6 pb-4">
										<section className="flex flex-col gap-1.5">
											<h3
												className={cn(
													typeClass("subtitle", size),
													"text-foreground",
												)}
												style={{ fontVariationSettings: fontWeights.semibold }}
											>
												About the role
											</h3>
											<p
												className={cn(
													typeClass("body", size),
													"leading-relaxed text-muted-foreground",
												)}
											>
												{match.summary.replace(
													"Senior Visual Designer",
													match.title,
												)}
											</p>
										</section>

										<section className="flex flex-col gap-1.5">
											<h3
												className={cn(
													typeClass("subtitle", size),
													"text-foreground",
												)}
												style={{ fontVariationSettings: fontWeights.semibold }}
											>
												What you’ll do
											</h3>
											<ul
												className={cn(
													typeClass("body", size),
													"flex list-disc flex-col gap-1.5 pl-4 leading-relaxed text-muted-foreground",
												)}
											>
												{match.responsibilities.map((item) => (
													<li key={item}>{item}</li>
												))}
											</ul>
										</section>

										<section className="flex flex-col gap-1.5">
											<h3
												className={cn(
													typeClass("subtitle", size),
													"text-foreground",
												)}
												style={{ fontVariationSettings: fontWeights.semibold }}
											>
												What we’re looking for
											</h3>
											<ul
												className={cn(
													typeClass("body", size),
													"flex list-disc flex-col gap-1.5 pl-4 leading-relaxed text-muted-foreground",
												)}
											>
												{match.requirements.map((item) => (
													<li key={item}>{item}</li>
												))}
											</ul>
										</section>
									</div>
								</>
							)}
						</div>

						{!showTimeline && (
							<div className="shrink-0 pt-4">
								<ApplicationButton
									fullWidth
									step={step}
									onClick={() => onApply(match.id)}
								/>
							</div>
						)}
					</motion.aside>
				</>
			)}
		</AnimatePresence>
	);
}

function ApplicationSuccess({
	match,
	salary,
	suggestions,
	onSelect,
	onApply,
}: {
	match: JobMatch;
	salary?: number;
	suggestions: JobMatch[];
	onSelect: (id: string) => void;
	onApply: (id: string) => void;
}) {
	const reduced = useReducedMotion();
	const [expanded, setExpanded] = useState(false);
	const [keyboardToggle, setKeyboardToggle] = useState(false);
	const instantHeight = keyboardToggle || reduced;
	const fade = {
		duration: keyboardToggle
			? 0
			: reduced
				? spring.fast.duration
				: expanded
					? spring.moderate.duration
					: spring.moderate.exit.duration,
		ease: [0.23, 1, 0.32, 1] as const,
	};
	return (
		<motion.section
			aria-label="Application submitted"
			className="mt-7 border-t border-border/60 pb-5"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={spring.moderate}
		>
			<div className="flex flex-col items-center py-10 text-center">
				<div
					aria-hidden="true"
					className="relative mb-5 grid size-16 place-items-center"
				>
					{!reduced &&
						Array.from({ length: 14 }, (_, i) => {
							const angle = (i * Math.PI) / 7;
							const distance = i % 2 === 0 ? 68 : 52;
							return (
								<motion.span
									key={angle}
									className={cn(
										"absolute h-2 w-1 rounded-full",
										["bg-yellow-500", "bg-green-500", "bg-violet-500"][i % 3],
									)}
									initial={{ opacity: 0, x: 0, y: 0 }}
									animate={{
										opacity: [0, 1, 1, 0],
										x: Math.cos(angle) * distance,
										y: Math.sin(angle) * distance,
										rotate: i * 53,
									}}
									transition={{
										duration: spring.slow.duration * 2,
										ease: "easeOut",
										delay: spring.fast.duration,
									}}
								/>
							);
						})}
					<motion.div
						className="relative"
						initial={reduced ? false : { scale: 0.9, y: 6, opacity: 0 }}
						animate={{ scale: 1, y: 0, opacity: 1 }}
						transition={spring.slow}
					>
						<CompletedMark size={64} />
					</motion.div>
				</div>
				<output
					className="text-xl tracking-tight"
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					Application submitted
				</output>
				<Button
					variant="secondary"
					className="mt-4"
					aria-expanded={expanded}
					onClick={(event) => {
						setKeyboardToggle(event.detail === 0);
						setExpanded((prev) => !prev);
					}}
				>
					{expanded ? "Hide application" : "View application"}
				</Button>
				<motion.div
					initial={false}
					inert={!expanded}
					aria-hidden={!expanded}
					className="w-full overflow-clip"
					animate={{ height: expanded ? "auto" : 0, opacity: expanded ? 1 : 0 }}
					transition={{
						height: instantHeight
							? { duration: 0 }
							: expanded
								? spring.moderate
								: fade,
						opacity: fade,
					}}
				>
					<dl className="pt-6 grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-left text-sm [&_dt]:text-muted-foreground [&_dd]:text-right">
						<dt>Role</dt>
						<dd>{match.title}</dd>
						<dt>Location</dt>
						<dd>{match.location}</dd>
						{salary !== undefined && (
							<>
								<dt>Expected salary</dt>
								<dd>₹{salary.toLocaleString("en-IN")} per year</dd>
							</>
						)}
					</dl>
				</motion.div>
			</div>
			{suggestions.length > 0 && (
				<div className="border-t border-border/60 pt-5">
					<h3
						className="mb-3 text-base"
						style={{ fontVariationSettings: fontWeights.semibold }}
					>
						More matches
					</h3>
					<CardGroup orientation="inline">
						{suggestions.map((job) => (
							<Card
								key={job.id}
								onClick={() => onSelect(job.id)}
								label={`View ${job.title} in ${job.location}`}
								className="px-1"
							>
								<MatchLogo job={job} className="size-11" />
								<CardHeader>
									<CardTitle>{job.title}</CardTitle>
									<CardDescription>{job.location}</CardDescription>
								</CardHeader>
								<CardFooter>
									<ApplicationButton onClick={() => onApply(job.id)} />
								</CardFooter>
							</Card>
						))}
					</CardGroup>
				</div>
			)}
		</motion.section>
	);
}
