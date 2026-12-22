import { motion, useReducedMotion } from "motion/react";
import { type CSSProperties, useEffect, useId, useState } from "react";
import { TsentaMark } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ThinkingStep } from "@/components/ui/thinking-steps";
import { fontWeights } from "@/lib/font-weight";
import { IconProvider } from "@/lib/icon-context";
import { fluidIcons } from "@/lib/icons-fluid";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const salaryStep = [
	"Confirm expected salary",
	"Review required",
	"Confirmed expected salary",
] as const;
const steps = [
	[
		"Review job description",
		"Reviewing the job description",
		"Reviewed the job description",
	],
	[
		"Find key requirements",
		"Finding key requirements",
		"Identified key requirements",
	],
	[
		"Tailor résumé summary",
		"Tailoring the résumé summary",
		"Updated the résumé summary",
	],
	[
		"Prioritize relevant skills",
		"Prioritizing relevant skills",
		"Prioritized relevant skills",
	],
	[
		"Open the application form",
		"Opening the application form",
		"Opened the application form",
	],
	salaryStep,
	["Fill in your details", "Filling in your details", "Filled in your details"],
	["Attach your résumé", "Attaching your résumé", "Attached your résumé"],
	[
		"Submit application",
		"Submitting your application",
		"Submitted your application",
	],
] as const;

const reviewStep = steps.indexOf(salaryStep);
const STEP_MS = 2400;
const SETTLE_EASE = [0.23, 1, 0.32, 1] as const;
export const finishedStep = steps.length;

/**
 * Off until applying goes through Tsenta with the user's recorded approval.
 * The run below is a simulation: on real jobs it would claim an application was
 * sent when none was.
 */
export const APPLY_ENABLED: boolean = false;

export function ApplicationButton({
	step,
	onClick,
	fullWidth = false,
}: {
	step?: number;
	onClick: () => void;
	fullWidth?: boolean;
}) {
	const review = step === reviewStep;
	const applying = isApplying(step);
	const tint = review ? "var(--color-orange-500)" : "var(--color-green-500)";
	return (
		<Button
			variant="secondary"
			size={fullWidth ? "default" : "compact"}
			disabled={!APPLY_ENABLED}
			onClick={onClick}
			style={
				applying
					? ({
							color: `color-mix(in oklab, ${tint} 62%, var(--foreground))`,
							borderColor: `color-mix(in oklab, ${tint} 35%, transparent)`,
							"--tint": `color-mix(in oklab, ${tint} 16%, transparent)`,
							"--tint-hover": `color-mix(in oklab, ${tint} 24%, transparent)`,
						} as CSSProperties)
					: undefined
			}
			className={cn(
				"border",
				fullWidth && "h-11 w-full rounded-full",
				!applying &&
					"border-border text-foreground [--tint:transparent] [--tint-hover:color-mix(in_oklab,var(--color-green-500)_16%,transparent)] hover:border-green-500/35 hover:text-[color:color-mix(in_oklab,var(--color-green-500)_62%,var(--foreground))] focus-visible:border-green-500/35 focus-visible:text-[color:color-mix(in_oklab,var(--color-green-500)_62%,var(--foreground))] focus-visible:[--tint:var(--tint-hover)]",
			)}
		>
			{review ? "Review required" : applying ? "Applying" : "Apply"}
		</Button>
	);
}

export function isApplying(step: number | undefined) {
	return step !== undefined && step < finishedStep;
}

// Local demo progress continues independently for each match while the panel is closed.
export function useApplications() {
	const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
	const [reviewOpen, setReviewOpen] = useState(true);
	const [showTimeline, setShowTimeline] = useState(false);
	const [runs, setRuns] = useState<
		Record<string, { start: number; salary?: number }>
	>({});
	const [now, setNow] = useState(0);
	const progress: Record<string, number> = {};
	let next = Infinity;
	for (const [id, { start, salary }] of Object.entries(runs)) {
		const limit = salary === undefined ? reviewStep : finishedStep;
		const step = Math.min(limit, Math.floor((now - start) / STEP_MS));
		progress[id] = step;
		if (step < limit) next = Math.min(next, start + (step + 1) * STEP_MS);
	}
	useEffect(() => {
		if (!Number.isFinite(next)) return;
		const timer = window.setTimeout(
			() => setNow(Math.max(next, Date.now())),
			Math.max(0, next - Date.now()),
		);
		return () => window.clearTimeout(timer);
	}, [next]);

	const [passed, setPassed] = useState<string[]>([]);
	function pass(id: string) {
		setPassed((prev) => [...prev, id]);
		if (selectedMatchId === id) select(null);
		setRuns((prev) => {
			const next = { ...prev };
			delete next[id];
			return next;
		});
	}
	function applyAll(ids: string[]) {
		const [first] = ids;
		if (!first) return;
		const start = Date.now();
		setNow(start);
		setRuns((prev) => {
			const updated = { ...prev };
			for (const id of ids) {
				if (!isApplying(progress[id])) updated[id] = { start };
			}
			return updated;
		});
		setSelectedMatchId(first);
		setReviewOpen(true);
		setShowTimeline(true);
	}
	function apply(id: string) {
		applyAll([id]);
	}
	function confirmSalary(id: string, salary: number) {
		if (progress[id] !== reviewStep) return;
		const resumed = Date.now();
		setNow(resumed);
		// Resume at the next checkpoint, excluding time spent waiting for review.
		setRuns((prev) => ({
			...prev,
			[id]: { start: resumed - (reviewStep + 1) * STEP_MS, salary },
		}));
	}
	function select(id: string | null) {
		setSelectedMatchId(id);
		setShowTimeline(false);
	}
	return {
		selectedMatchId,
		showTimeline,
		progress,
		applyAll,
		pass,
		passed,
		apply,
		select,
		review: {
			open: reviewOpen,
			setOpen: setReviewOpen,
			salary: selectedMatchId ? runs[selectedMatchId]?.salary : undefined,
			onConfirm: (salary: number) => {
				if (selectedMatchId) confirmSalary(selectedMatchId, salary);
			},
		},
	};
}

function BrandedProgress() {
	return (
		<span
			aria-hidden="true"
			className="relative grid size-5 place-items-center text-yellow-500"
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 20 20"
				fill="none"
				className="absolute inset-0 size-full motion-safe:animate-spin"
				stroke="currentColor"
				strokeWidth="2.2"
			>
				<circle cx="10" cy="10" r="8.5" opacity=".25" />
				<circle
					cx="10"
					cy="10"
					r="8.5"
					strokeDasharray="35 54"
					strokeLinecap="round"
				/>
			</svg>
			<span className="grid size-3.5 place-items-center rounded-full bg-yellow-500 text-yellow-100">
				<TsentaMark className="w-2.5" />
			</span>
		</span>
	);
}

export function CompletedMark({ size = 20 }: { size?: number }) {
	return (
		<span
			aria-hidden="true"
			style={{ width: size, height: size }}
			className="grid shrink-0 place-items-center rounded-full bg-green-500 text-green-100"
		>
			<TsentaMark className="w-[56%]" />
		</span>
	);
}

// Single confirmation pulse converts the arriving right-to-left shimmer into the settled marker.
function MarkerBurst({ tone }: { tone: "green" | "orange" }) {
	const reduced = useReducedMotion();
	if (reduced) return null;
	return (
		<motion.span
			aria-hidden="true"
			initial={{ opacity: 0.45, scale: 0.92 }}
			animate={{ opacity: 0, scale: 1.75 }}
			transition={{ duration: 0.36, ease: SETTLE_EASE }}
			className={cn(
				"pointer-events-none absolute inset-0 rounded-full ring-2",
				tone === "green" ? "ring-green-500/70" : "ring-orange-500/70",
			)}
		/>
	);
}

function CompletedStepMark() {
	const reduced = useReducedMotion();
	return (
		<span className="relative grid size-5 shrink-0 place-items-center">
			<MarkerBurst tone="green" />
			<motion.span
				initial={{ opacity: 0, scale: reduced ? 1 : 0.85 }}
				animate={{ opacity: 1, scale: 1 }}
				transition={spring.moderate}
				className="grid size-5 place-items-center"
			>
				<CompletedMark />
			</motion.span>
		</span>
	);
}

function ReviewStepMark() {
	const reduced = useReducedMotion();
	return (
		<span className="relative grid size-5 shrink-0 place-items-center">
			<MarkerBurst tone="orange" />
			<motion.span
				aria-hidden="true"
				initial={{ opacity: 0, scale: reduced ? 1 : 0.85 }}
				animate={{ opacity: 1, scale: 1 }}
				transition={spring.moderate}
				className="grid size-5 place-items-center rounded-full bg-orange-500 text-orange-100"
			>
				<TsentaMark className="w-[56%]" />
			</motion.span>
		</span>
	);
}

const activityIcons = {
	...fluidIcons,
	loader: BrandedProgress,
	"circle-alert": ReviewStepMark,
	check: CompletedStepMark,
};

export type ApplicationReview = ReturnType<typeof useApplications>["review"];

function SalaryReview({ open, setOpen, onConfirm }: ApplicationReview) {
	const [amount, setAmount] = useState("");
	const [invalid, setInvalid] = useState(false);
	const id = useId();
	if (!open)
		return (
			<Button
				size="compact"
				variant="secondary"
				className="mt-1 self-start"
				onClick={() => setOpen(true)}
			>
				Add expected salary
			</Button>
		);
	return (
		<form
			className="mt-1 mb-2 flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault();
				const value = amount.trim();
				const salary = Number(value.replaceAll(",", ""));
				if (
					(!/^\d+$/.test(value) &&
						value !== salary.toLocaleString("en-IN") &&
						value !== salary.toLocaleString("en-US")) ||
					!Number.isSafeInteger(salary) ||
					salary < 1
				) {
					setInvalid(true);
					return;
				}
				onConfirm(salary);
			}}
		>
			<Field data-invalid={invalid || undefined}>
				<FieldLabel htmlFor={id}>
					What’s your expected annual salary in INR?
				</FieldLabel>
				<Input
					id={id}
					inputMode="numeric"
					autoComplete="off"
					placeholder="e.g. 12,00,000"
					aria-invalid={invalid}
					aria-required="true"
					value={amount}
					onChange={(event) => {
						setAmount(event.target.value);
						setInvalid(false);
					}}
				/>
				{invalid && (
					<FieldError>Enter a positive amount in whole rupees.</FieldError>
				)}
			</Field>
			<div className="flex items-center justify-end gap-2">
				<Button type="button" variant="ghost" onClick={() => setOpen(false)}>
					Later
				</Button>
				<Button type="submit">Continue</Button>
			</div>
		</form>
	);
}

export function ApplicationTimeline({
	step,
	review: salaryReview,
}: {
	step: number;
	review: ApplicationReview;
}) {
	const reduced = useReducedMotion();

	return (
		<motion.section
			aria-label="Application activity"
			exit={{
				opacity: 0,
				y: reduced ? 0 : -6,
				transition: spring.moderate.exit,
			}}
			initial={{ opacity: 0, y: reduced ? 0 : 6 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
			className="mt-7 pb-4"
			style={{ "--step-ms": `${STEP_MS}ms` } as CSSProperties}
		>
			<h3
				className="mb-5 text-lg tracking-tight"
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				Activity
			</h3>
			<output className="sr-only">{steps[step][1]}</output>
			<IconProvider icons={activityIcons}>
				<div>
					{steps.map(([pending, loading, complete], index) => {
						if (index > step) return null;
						const active = step === index;
						const completed = step > index;
						const review = active && index === reviewStep;
						return (
							<div
								key={pending}
								data-application-step={
									completed ? "complete" : review ? "review" : "active"
								}
							>
								<ThinkingStep
									label={completed ? complete : active ? loading : pending}
									description={
										completed && index === reviewStep && salaryReview.salary
											? `₹${salaryReview.salary.toLocaleString("en-IN")} per year`
											: undefined
									}
									icon={
										review ? "circle-alert" : completed ? "check" : "loader"
									}
									status={completed || review ? "complete" : "active"}
									isLast={index === step}
									delay={0}
									className="application-step"
								>
									{review && <SalaryReview {...salaryReview} />}
								</ThinkingStep>
							</div>
						);
					})}
				</div>
			</IconProvider>
		</motion.section>
	);
}
