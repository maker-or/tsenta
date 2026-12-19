import NumberFlow from "@number-flow/react";
import {
	AnimatePresence,
	type MotionValue,
	motion,
	useReducedMotion,
	useSpring,
	useTransform,
	wrap,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { FlameMark, NotionMark, PurpleMark } from "@/components/company-marks";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

export interface MonthlySummaryStat {
	month: string;
	applications: number;
	responses: number;
	interviews: number;
}

export const MONTHLY_STATS: readonly MonthlySummaryStat[] = [
	{ month: "January", applications: 14, responses: 3, interviews: 1 },
	{ month: "February", applications: 19, responses: 5, interviews: 2 },
	{ month: "March", applications: 27, responses: 8, interviews: 4 },
	{ month: "April", applications: 16, responses: 4, interviews: 2 },
	{ month: "May", applications: 31, responses: 9, interviews: 5 },
	{ month: "June", applications: 22, responses: 7, interviews: 3 },
	{ month: "July", applications: 18, responses: 4, interviews: 1 },
	{ month: "August", applications: 29, responses: 10, interviews: 4 },
	{ month: "September", applications: 34, responses: 11, interviews: 5 },
	{ month: "October", applications: 21, responses: 5, interviews: 2 },
	{ month: "November", applications: 26, responses: 7, interviews: 3 },
	{ month: "December", applications: 24, responses: 6, interviews: 3 },
];

const DEFAULT_MONTH_INDEX = MONTHLY_STATS.length - 1;
const COUNT_FORMAT = { minimumIntegerDigits: 2 };
const DRAG_STEP_PX = 5;
const WHEEL_STEP_THRESHOLD = 18;
const SHOWN_ICON = { opacity: 1, scale: 1, filter: "blur(0px)" };
const HIDDEN_ICON = { opacity: 0, scale: 0.6, filter: "blur(4px)" };
const ICON_ENTER = {
	type: "tween" as const,
	duration: spring.fast.duration,
	ease: "easeOut" as const,
};
const ICON_LEAVE = {
	type: "tween" as const,
	...spring.fast.exit,
	ease: "easeIn" as const,
};

function ResponseIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 32 29"
			className={className}
			fill="none"
			aria-hidden="true"
		>
			<path
				fill="currentColor"
				d="M8 3h16a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-8.2L9 28.6V23H8a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6Z"
			/>
			<rect x="8" y="9.5" width="14" height="3" rx="1.5" fill="#15803d" />
			<rect x="8" y="15.5" width="9" height="3" rx="1.5" fill="#15803d" />
		</svg>
	);
}

function InterviewsIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 32 32"
			className={className}
			fill="none"
			aria-hidden="true"
		>
			<rect x="4" y="6" width="24" height="24" rx="5" fill="currentColor" />
			<rect x="12" y="2.5" width="8" height="6" rx="3" fill="#5b21b6" />
			<rect x="8.5" y="13" width="7" height="2.6" rx="1.3" fill="#5b21b6" />
			<rect x="8.5" y="20.5" width="7" height="2.6" rx="1.3" fill="#5b21b6" />
			<path
				d="M18.8 14.6l2.1 2.1 3-4.9M18.8 22.1l2.1 2.1 3-4.9"
				stroke="#5b21b6"
				strokeWidth="2.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

const monthIndexOf = (step: number) => wrap(0, MONTHLY_STATS.length, step);
// Repeat January so the reel can cross December in either direction.
const REEL_MONTHS = [...MONTHLY_STATS, MONTHLY_STATS[0]];

function MonthlyCount({
	metric,
	value,
	y,
	className,
}: {
	metric: "responses" | "interviews";
	value: number;
	y: MotionValue<string>;
	className: string;
}) {
	return (
		<span
			className={cn(
				"relative inline-grid overflow-clip tabular-nums",
				className,
			)}
			style={{ fontVariationSettings: fontWeights.semibold }}
		>
			<span className="opacity-0">{String(value).padStart(2, "0")}</span>
			<motion.span
				aria-hidden="true"
				className="absolute inset-0"
				style={{ y }}
			>
				{REEL_MONTHS.map((month, index) => (
					<span
						key={index === 0 ? "start" : month.month}
						className="block h-full"
					>
						{String(month[metric]).padStart(2, "0")}
					</span>
				))}
			</motion.span>
		</span>
	);
}

// Cascading ~2s reveal on mount/refresh so users see metrics load in left-to-right.
const LOAD_RESOLVE_MS = [1800, 1980, 2160] as const;
export const SUMMARY_LOAD_COMPLETE_MS =
	LOAD_RESOLVE_MS[LOAD_RESOLVE_MS.length - 1];
const SHIMMER_DELAY_MS = [0, 180, 360] as const;
const DIGIT_SLOT_STYLE = (delayMs: number, reducedMotion: boolean) => ({
	backgroundImage:
		"linear-gradient(90deg, color-mix(in srgb, currentColor 18%, transparent) 0%, color-mix(in srgb, currentColor 18%, transparent) 30%, color-mix(in srgb, currentColor 46%, transparent) 50%, color-mix(in srgb, currentColor 18%, transparent) 70%, color-mix(in srgb, currentColor 18%, transparent) 100%)",
	backgroundSize: "300% 100%",
	animation: reducedMotion
		? "none"
		: `shimmer 1.35s ease-in-out ${delayMs}ms infinite`,
});

function MetricCountSlot({
	ready,
	delayMs,
	reducedMotion,
	className,
	children,
}: {
	ready: boolean;
	delayMs: number;
	reducedMotion: boolean;
	className: string;
	children: React.ReactNode;
}) {
	return (
		<span
			className={cn(
				"relative inline-grid h-[1lh] align-top tabular-nums",
				className,
			)}
		>
			{/* Reserve exact 2-digit width so nothing shifts when counts resolve. */}
			<span
				aria-hidden="true"
				className="invisible col-start-1 row-start-1 select-none"
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				00
			</span>
			<AnimatePresence mode="popLayout" initial={false}>
				{ready ? (
					<motion.span
						key="value"
						initial={
							reducedMotion
								? { opacity: 0 }
								: { opacity: 0, y: 6, filter: "blur(3px)" }
						}
						animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
						transition={spring.moderate}
						className="col-start-1 row-start-1 flex h-full items-center"
					>
						{children}
					</motion.span>
				) : (
					<motion.span
						key="loading"
						aria-hidden="true"
						initial={false}
						exit={
							reducedMotion
								? { opacity: 0, transition: spring.fast.exit }
								: {
										opacity: 0,
										y: -4,
										scale: 0.92,
										filter: "blur(3px)",
										transition: spring.fast.exit,
									}
						}
						className="col-start-1 row-start-1 flex items-center justify-center gap-[0.1em] self-center"
					>
						<span
							className="h-[0.74em] w-[0.42em] rounded-[0.2em]"
							style={DIGIT_SLOT_STYLE(delayMs, reducedMotion)}
						/>
						<span
							className="h-[0.74em] w-[0.42em] rounded-[0.2em]"
							style={DIGIT_SLOT_STYLE(delayMs + 90, reducedMotion)}
						/>
					</motion.span>
				)}
			</AnimatePresence>
		</span>
	);
}

export function MonthlySummary() {
	const { size } = useSizeContext();
	const icons = useIcons();
	const prefersReducedMotion = useReducedMotion();
	// Keep the position continuous across year boundaries. Only wrap for display.
	const [position, setPosition] = useState(DEFAULT_MONTH_INDEX);
	const monthIndex = monthIndexOf(position);
	const reel = useSpring(DEFAULT_MONTH_INDEX, {
		visualDuration: spring.moderate.duration,
		bounce: spring.moderate.bounce,
	});
	const reelY = useTransform(reel, (step) => `${-100 * monthIndexOf(step)}%`);
	useEffect(() => {
		if (prefersReducedMotion) reel.jump(position);
		else reel.set(position);
	}, [position, prefersReducedMotion, reel]);
	const [loadedCount, setLoadedCount] = useState(0);
	useEffect(() => {
		const timers = LOAD_RESOLVE_MS.map((ms, index) =>
			window.setTimeout(() => {
				setLoadedCount((prev) => Math.max(prev, index + 1));
			}, ms),
		);
		return () => {
			for (const timer of timers) window.clearTimeout(timer);
		};
	}, []);
	const [scrollDir, setScrollDir] = useState<1 | -1>(1);
	const [isHovered, setIsHovered] = useState(false);
	const [isDragging, setIsDragging] = useState(false);

	const monthRef = useRef<HTMLButtonElement>(null);
	const dragLastYRef = useRef(0);
	const dragMovedRef = useRef(false);
	const suppressClickRef = useRef(false);
	const wheelAccumulatorRef = useRef(0);
	const wheelResetTimerRef = useRef<number | null>(null);

	const ChevronDownIcon = icons["chevron-down"];
	const ChevronsUpDownIcon = icons["chevrons-up-down"];
	const current = MONTHLY_STATS[monthIndex];
	const showActiveCue = isHovered || isDragging;

	const stepMonth = (delta: 1 | -1) => {
		setScrollDir(delta);
		setPosition((prev) => prev + delta);
	};

	const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
		if (event.button !== 0) return;

		suppressClickRef.current = false;
		dragLastYRef.current = event.clientY;
		dragMovedRef.current = false;
		setIsDragging(true);

		const prevCursor = document.body.style.cursor;
		const prevUserSelect = document.body.style.userSelect;
		document.body.style.cursor = "ns-resize";
		document.body.style.userSelect = "none";

		const handlePointerMove = (moveEvent: PointerEvent) => {
			const deltaY = moveEvent.clientY - dragLastYRef.current;
			if (Math.abs(deltaY) > 2) {
				dragMovedRef.current = true;
			}

			const steps =
				deltaY >= 0
					? Math.floor(deltaY / DRAG_STEP_PX)
					: Math.ceil(deltaY / DRAG_STEP_PX);

			if (steps !== 0) {
				const dir: 1 | -1 = steps > 0 ? -1 : 1;
				dragLastYRef.current += steps * DRAG_STEP_PX;
				setScrollDir(dir);
				setPosition((prev) => prev - steps);
			}
		};

		const cleanup = () => {
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", cleanup);
			window.removeEventListener("pointercancel", cleanup);
			document.body.style.cursor = prevCursor;
			document.body.style.userSelect = prevUserSelect;
			if (dragMovedRef.current) {
				suppressClickRef.current = true;
				window.setTimeout(() => {
					suppressClickRef.current = false;
				}, 0);
			}
			setIsDragging(false);
		};

		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", cleanup);
		window.addEventListener("pointercancel", cleanup);
	};

	useEffect(() => {
		const el = monthRef.current;
		if (!el) return;

		const handleWheel = (event: WheelEvent) => {
			if (Math.abs(event.deltaY) < 0.5) return;
			event.preventDefault();

			wheelAccumulatorRef.current += event.deltaY;

			if (wheelResetTimerRef.current !== null) {
				window.clearTimeout(wheelResetTimerRef.current);
			}
			wheelResetTimerRef.current = window.setTimeout(() => {
				wheelAccumulatorRef.current = 0;
			}, 160);

			if (Math.abs(wheelAccumulatorRef.current) >= WHEEL_STEP_THRESHOLD) {
				const dir = wheelAccumulatorRef.current > 0 ? 1 : -1;
				wheelAccumulatorRef.current = 0;
				setScrollDir(dir);
				setPosition((prev) => prev + dir);
			}
		};

		el.addEventListener("wheel", handleWheel, { passive: false });
		return () => {
			el.removeEventListener("wheel", handleWheel);
			if (wheelResetTimerRef.current !== null) {
				window.clearTimeout(wheelResetTimerRef.current);
			}
		};
	}, []);

	return (
		<p
			aria-busy={loadedCount < LOAD_RESOLVE_MS.length}
			className={cn(typeClass("display", size), "text-muted-foreground")}
			style={{ fontVariationSettings: fontWeights.normal }}
		>
			{loadedCount < LOAD_RESOLVE_MS.length && (
				<span className="sr-only">Loading monthly summary</span>
			)}
			In{" "}
			<button
				ref={monthRef}
				type="button"
				onPointerDown={handlePointerDown}
				onClick={() => {
					if (suppressClickRef.current) {
						suppressClickRef.current = false;
						return;
					}
					stepMonth(1);
				}}
				onMouseEnter={() => setIsHovered(true)}
				onMouseLeave={() => setIsHovered(false)}
				onFocus={() => setIsHovered(true)}
				onBlur={() => setIsHovered(false)}
				onKeyDown={(event) => {
					if (event.key === "ArrowDown") {
						event.preventDefault();
						stepMonth(-1);
					} else if (event.key === "ArrowUp") {
						event.preventDefault();
						stepMonth(1);
					}
				}}
				aria-label={`Selected month: ${current.month}. Drag up or down, or scroll, to switch months.`}
				title="Drag up or down to change month"
				className={cn(
					"group relative -mx-1.5 inline-flex touch-none cursor-ns-resize items-baseline gap-1 rounded-lg px-1.5 py-0.5 align-baseline text-foreground select-none transition-colors duration-80",
					"hover:bg-hover active:bg-active focus-visible:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]",
					isDragging && "bg-hover",
				)}
				style={{ fontVariationSettings: fontWeights.bold }}
			>
				<span className="relative inline-grid overflow-hidden">
					{/* Reserve the widest month in the active font. */}
					<span
						aria-hidden="true"
						className="invisible col-start-1 row-start-1"
					>
						September
					</span>
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={current.month}
							initial={
								prefersReducedMotion
									? { opacity: 0 }
									: { opacity: 0, y: scrollDir * 6 }
							}
							animate={{ opacity: 1, y: 0 }}
							exit={
								prefersReducedMotion
									? { opacity: 0, transition: spring.fast.exit }
									: {
											opacity: 0,
											y: scrollDir * -6,
											transition: spring.fast.exit,
										}
							}
							transition={spring.fast}
							className="col-start-1 row-start-1 text-center"
						>
							{current.month}
						</motion.span>
					</AnimatePresence>
				</span>

				<span
					aria-hidden="true"
					className={cn(
						"relative inline-grid size-[0.68em] shrink-0 place-items-center self-center text-muted-foreground/75 transition-colors duration-80 group-hover:text-foreground",
						isDragging && "text-foreground",
					)}
				>
					<motion.span
						className="col-start-1 row-start-1 flex items-center justify-center"
						initial={false}
						animate={showActiveCue ? HIDDEN_ICON : SHOWN_ICON}
						transition={showActiveCue ? ICON_LEAVE : ICON_ENTER}
					>
						<ChevronDownIcon className="size-full" strokeWidth={2} />
					</motion.span>
					<motion.span
						className="col-start-1 row-start-1 flex items-center justify-center"
						initial={false}
						animate={showActiveCue ? SHOWN_ICON : HIDDEN_ICON}
						transition={showActiveCue ? ICON_ENTER : ICON_LEAVE}
					>
						<ChevronsUpDownIcon className="size-full" strokeWidth={2} />
					</motion.span>
				</span>
			</button>
			{", you’ve sent "}
			<span
				aria-hidden="true"
				className="inline-flex align-middle text-[var(--surface-1)]"
			>
				<span className="relative z-30 flex size-[1.05em] items-center justify-center rounded-full bg-blue-500 ring-2 ring-[var(--surface-1)]">
					<PurpleMark className="h-[62%] w-auto" />
				</span>
				<span className="relative z-20 -ml-[0.3em] flex size-[1.05em] items-center justify-center rounded-full bg-blue-500 ring-2 ring-[var(--surface-1)]">
					<FlameMark className="h-[66%] w-auto" />
				</span>
				<span className="relative z-10 -ml-[0.3em] flex size-[1.05em] items-center justify-center rounded-full bg-blue-500 ring-2 ring-[var(--surface-1)]">
					<NotionMark className="h-[68%] w-auto" />
				</span>
			</span>{" "}
			<MetricCountSlot
				ready={loadedCount >= 1}
				delayMs={SHIMMER_DELAY_MS[0]}
				reducedMotion={prefersReducedMotion ?? false}
				className="text-blue-500"
			>
				<NumberFlow
					value={current.applications}
					format={COUNT_FORMAT}
					className="text-blue-500 tabular-nums"
					style={{ fontVariationSettings: fontWeights.semibold }}
				/>
			</MetricCountSlot>{" "}
			applications, landing{" "}
			<ResponseIcon className="inline-flex h-[0.95em] w-auto align-middle text-green-500" />{" "}
			<MetricCountSlot
				ready={loadedCount >= 2}
				delayMs={SHIMMER_DELAY_MS[1]}
				reducedMotion={prefersReducedMotion ?? false}
				className="text-green-500"
			>
				<MonthlyCount
					metric="responses"
					value={current.responses}
					y={reelY}
					className="text-green-500"
				/>
			</MetricCountSlot>{" "}
			responses and{" "}
			<InterviewsIcon className="inline-flex h-[1.05em] w-auto align-middle text-violet-500" />{" "}
			<MetricCountSlot
				ready={loadedCount >= 3}
				delayMs={SHIMMER_DELAY_MS[2]}
				reducedMotion={prefersReducedMotion ?? false}
				className="text-violet-500"
			>
				<MonthlyCount
					metric="interviews"
					value={current.interviews}
					y={reelY}
					className="text-violet-500"
				/>
			</MetricCountSlot>{" "}
			interviews
		</p>
	);
}
