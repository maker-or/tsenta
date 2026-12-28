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
import { useEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "@/components/dashboard-data";
import { PersonFace } from "@/components/person-face";
import { Button } from "@/components/ui/button";
import { type Applications, needsPerson } from "@/components/use-applications";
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

const MONTHS_SHOWN = 12;
const DEFAULT_MONTH_INDEX = MONTHS_SHOWN - 1;

const monthName = (date: Date) =>
	date.toLocaleString("en-US", { month: "long", timeZone: "UTC" });

/** The last 12 months, oldest first, for the month names before counts load. */
function placeholderStats(): MonthlySummaryStat[] {
	const now = new Date();
	return Array.from({ length: MONTHS_SHOWN }, (_, index) => ({
		month: monthName(
			new Date(
				Date.UTC(
					now.getUTCFullYear(),
					now.getUTCMonth() - DEFAULT_MONTH_INDEX + index,
					1,
				),
			),
		),
		applications: 0,
		responses: 0,
		interviews: 0,
	}));
}

function useMonthlyStats(sentIds: string | undefined) {
	const { months, refreshMonths } = useDashboard();
	const [placeholder] = useState(placeholderStats);
	const data = months.status === "ready" ? months.data : null;
	// Something was sent, so these numbers are old. They are asked for again rather
	// than added to here: nothing says which applications they already count.
	const before = useRef<string[] | null>(null);
	useEffect(() => {
		if (sentIds === undefined) return;
		const ids = sentIds.split(" ").filter(Boolean);
		const known = before.current;
		before.current = ids;
		if (known && ids.some((id) => !known.includes(id))) refreshMonths();
	}, [sentIds, refreshMonths]);
	const stats = useMemo(
		() =>
			data?.map((row) => ({
				...row,
				month: monthName(new Date(`${row.month}-01T00:00:00Z`)),
			})) ?? placeholder,
		[data, placeholder],
	);
	return { stats, status: months.status };
}

const DRAG_STEP_PX = 5;
// A finger that lands on the month is usually scrolling the page. Only one that stays
// still this long takes hold of it, and a month is further apart, since fingers wobble.
const TOUCH = { holdMs: 300, slopPx: 8, stepPx: 12 };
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

function AttentionIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 32 32"
			className={className}
			fill="none"
			aria-hidden="true"
		>
			<circle cx="16" cy="16" r="13.5" fill="currentColor" />
			<rect x="14.2" y="8" width="3.6" height="10.5" rx="1.8" fill="#92400e" />
			<circle cx="16" cy="22.8" r="2.2" fill="#92400e" />
		</svg>
	);
}

/** How many applications wait for them, whatever the month. It leads to those. */
function NeedsAttention({
	count,
	onPress,
}: {
	count: number;
	onPress: () => void;
}) {
	return (
		<motion.span
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={spring.moderate}
		>
			{/* biome-ignore lint/a11y/useValidAnchor: it leads down this page, and a button can’t break over lines like the text. */}
			<a
				href="#your-applications"
				onClick={(event) => {
					event.preventDefault();
					onPress();
				}}
				className="-mx-1.5 rounded-lg box-decoration-clone px-1.5 py-0.5 transition-colors duration-80 hover:bg-hover hover:text-foreground active:bg-active focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
			>
				<AttentionIcon className="inline-flex h-[0.95em] w-auto align-middle text-amber-500" />{" "}
				<span
					className="text-amber-500 tabular-nums"
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{count}
				</span>{" "}
				{count === 1 ? "application needs" : "applications need"} your attention
			</a>
		</motion.span>
	);
}

const monthIndexOf = (step: number) => wrap(0, MONTHS_SHOWN, step);

function MonthlyCount({
	stats,
	metric,
	value,
	y,
	className,
}: {
	stats: readonly MonthlySummaryStat[];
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
			<span className="opacity-0">{value}</span>
			<motion.span
				aria-hidden="true"
				className="absolute inset-0"
				style={{ y }}
			>
				{/* Repeat the first month so the reel can cross the ends. */}
				{[...stats, stats[0]].map((month, index) => (
					<span
						key={index === 0 ? "start" : month.month}
						className="block h-full"
					>
						{month[metric]}
					</span>
				))}
			</motion.span>
		</span>
	);
}

// Cascading ~2s reveal on mount/refresh so users see metrics load in left-to-right.
// Counts also wait for the real numbers, however long those take.
const LOAD_RESOLVE_MS = [1800, 1980, 2160] as const;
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
	count,
	ready,
	delayMs,
	reducedMotion,
	className,
	children,
}: {
	/** Undefined while it loads. */
	count: number | undefined;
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
			{/* Room for the count as soon as it is known, which is before it shows. Until
			    then, for the two digits most have. */}
			<span
				aria-hidden="true"
				className="invisible col-start-1 row-start-1 select-none"
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				{count ?? "00"}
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
					</motion.span>
				)}
			</AnimatePresence>
		</span>
	);
}

/** The first letters of the companies they applied to last. */
function CompanyInitials({ names }: { names: string[] }) {
	return (
		<span
			aria-hidden="true"
			className="inline-flex align-middle text-[var(--surface-1)]"
		>
			{names.map((name, index) => (
				<span
					key={name}
					className={cn(
						"relative flex size-[1.05em] items-center justify-center rounded-full bg-blue-500 ring-2 ring-[var(--surface-1)]",
						index > 0 && "-ml-[0.3em]",
					)}
					style={{
						zIndex: names.length - index,
						fontVariationSettings: fontWeights.bold,
					}}
				>
					<span className="text-[0.55em] leading-none">
						{Array.from(name)[0]?.toUpperCase()}
					</span>
				</span>
			))}
		</span>
	);
}

export function MonthlySummary({
	applications: { rows },
	onAttention,
}: {
	applications: Applications;
	/** Shows them the applications that need them. */
	onAttention: () => void;
}) {
	const sent = rows?.filter(({ stage }) => stage === "sent");
	// The same ones that have a button in Your applications.
	const waiting =
		rows?.filter(({ stage, jobId }) => jobId && needsPerson(stage)).length ?? 0;
	const attention = waiting > 0 && (
		<NeedsAttention count={waiting} onPress={onAttention} />
	);
	const companies = [
		...new Set(sent?.flatMap(({ companyName }) => companyName ?? [])),
	].slice(0, 3);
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

	// Kept as state, since the month comes and goes with what there is to say.
	const [monthButton, setMonthButton] = useState<HTMLButtonElement | null>(
		null,
	);
	const dragLastYRef = useRef(0);
	const dragMovedRef = useRef(false);
	/** A finger has hold of the month, so the page must not scroll. */
	const heldRef = useRef(false);
	const suppressClickRef = useRef(false);
	const wheelAccumulatorRef = useRef(0);
	const wheelResetTimerRef = useRef<number | null>(null);

	const ChevronDownIcon = icons["chevron-down"];
	const ChevronsUpDownIcon = icons["chevrons-up-down"];
	const { stats, status } = useMonthlyStats(
		sent?.map(({ id }) => id).join(" "),
	);
	const current = stats[monthIndex];
	const known = status === "ready" ? current : undefined;
	const failed = status === "error";
	const { jobs, reload } = useDashboard();
	const revealed = status === "loading" ? 0 : loadedCount;
	const showActiveCue = isHovered || isDragging;

	const stepMonth = (delta: 1 | -1) => {
		setScrollDir(delta);
		setPosition((prev) => prev + delta);
	};

	const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
		if (event.button !== 0 || !event.isPrimary) return;

		const { pointerId, clientX: startX, clientY: startY } = event;
		const touch = event.pointerType === "touch";
		const stepPx = touch ? TOUCH.stepPx : DRAG_STEP_PX;
		const prevCursor = document.body.style.cursor;
		const prevUserSelect = document.body.style.userSelect;
		let dragging = false;
		let holdTimer: number | undefined;

		suppressClickRef.current = false;
		dragLastYRef.current = startY;
		dragMovedRef.current = false;

		const take = () => {
			dragging = true;
			setIsDragging(true);
			document.body.style.cursor = "ns-resize";
			document.body.style.userSelect = "none";
			if (!touch) return;
			heldRef.current = true;
			// Letting go again is not a tap.
			dragMovedRef.current = true;
			// Android only: an iPhone has no way to do this from a page.
			navigator.vibrate?.(10);
		};

		const handlePointerMove = (moveEvent: PointerEvent) => {
			if (moveEvent.pointerId !== pointerId) return;
			if (!dragging) {
				const moved = Math.hypot(
					moveEvent.clientX - startX,
					moveEvent.clientY - startY,
				);
				if (moved > TOUCH.slopPx) cleanup();
				else dragLastYRef.current = moveEvent.clientY;
				return;
			}
			const deltaY = moveEvent.clientY - dragLastYRef.current;
			if (Math.abs(deltaY) > 2) {
				dragMovedRef.current = true;
			}

			const steps = Math.trunc(deltaY / stepPx);
			if (steps !== 0) {
				const dir: 1 | -1 = steps > 0 ? -1 : 1;
				dragLastYRef.current += steps * stepPx;
				setScrollDir(dir);
				setPosition((prev) => prev - steps);
			}
		};

		const handlePointerEnd = (endEvent: PointerEvent) => {
			if (endEvent.pointerId === pointerId) cleanup();
		};

		const cleanup = () => {
			window.clearTimeout(holdTimer);
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerEnd);
			window.removeEventListener("pointercancel", handlePointerEnd);
			if (!dragging) return;
			heldRef.current = false;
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

		if (touch) holdTimer = window.setTimeout(take, TOUCH.holdMs);
		else take();
		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerEnd);
		window.addEventListener("pointercancel", handlePointerEnd);
	};

	useEffect(() => {
		if (!monthButton) return;
		// Always listening: a phone decides on scrolling as soon as the finger lands.
		const keepStill = (event: TouchEvent) => {
			if (heldRef.current && event.cancelable) event.preventDefault();
		};
		monthButton.addEventListener("touchmove", keepStill, { passive: false });
		return () => monthButton.removeEventListener("touchmove", keepStill);
	}, [monthButton]);

	useEffect(() => {
		const el = monthButton;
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
	}, [monthButton]);

	// Never a zero here: that would be a false claim.
	if (failed) {
		return (
			<div role="alert" className="flex flex-col items-start gap-3">
				<p
					className={cn(typeClass("display", size), "text-muted-foreground")}
					style={{ fontVariationSettings: fontWeights.normal }}
				>
					<PersonFace className="relative -top-[0.07em] -my-[0.3em] inline-block size-[1.4em] align-middle text-blue-500" />{" "}
					We couldn’t load{" "}
					<span
						className="text-foreground"
						style={{ fontVariationSettings: fontWeights.bold }}
					>
						your numbers
					</span>{" "}
					this time.
				</p>
				{/* With Tsenta down, the picture below has the button for the whole page. */}
				{!(jobs.status === "error" && jobs.unreachable) && (
					<Button variant="secondary" size="compact" onClick={() => reload()}>
						Try again
					</Button>
				)}
			</div>
		);
	}

	// Nothing to count yet, for someone who has just begun.
	if (
		status === "ready" &&
		stats.every(({ applications }) => applications === 0)
	) {
		return (
			<p
				className={cn(typeClass("display", size), "text-muted-foreground")}
				style={{ fontVariationSettings: fontWeights.normal }}
			>
				<PersonFace className="relative -top-[0.07em] -my-[0.3em] inline-block size-[1.4em] align-middle text-blue-500" />{" "}
				You haven’t applied anywhere yet. Let’s find your{" "}
				<span
					className="text-foreground"
					style={{ fontVariationSettings: fontWeights.bold }}
				>
					first one
				</span>
				. {attention}
			</p>
		);
	}

	return (
		<p
			aria-busy={revealed < LOAD_RESOLVE_MS.length}
			className={cn(typeClass("display", size), "text-muted-foreground")}
			style={{ fontVariationSettings: fontWeights.normal }}
		>
			{revealed < LOAD_RESOLVE_MS.length && (
				<span className="sr-only">Loading monthly summary</span>
			)}
			In{" "}
			<button
				ref={setMonthButton}
				type="button"
				onPointerDown={handlePointerDown}
				// Holding a finger down opens this on Android.
				onContextMenu={(event) => {
					if (heldRef.current) event.preventDefault();
				}}
				onClick={() => {
					if (suppressClickRef.current) {
						suppressClickRef.current = false;
						return;
					}
					stepMonth(1);
				}}
				// A finger never leaves, and the arrows would stay.
				onPointerEnter={(event) => setIsHovered(event.pointerType === "mouse")}
				onPointerLeave={() => setIsHovered(false)}
				onFocus={(event) =>
					setIsHovered(event.currentTarget.matches(":focus-visible"))
				}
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
				aria-label={`Selected month: ${current.month}. Drag up or down, or scroll, to switch months. On a touch screen, press and hold first.`}
				title="Drag up or down to change month"
				className={cn(
					"group relative -mx-1.5 inline-flex touch-manipulation cursor-ns-resize items-baseline gap-1 rounded-lg px-1.5 py-0.5 align-baseline text-foreground select-none transition-[color,background-color,scale] duration-80 [-webkit-touch-callout:none]",
					// The word under a finger goes away as the month changes, and a phone then never
					// says that the finger was lifted. So the button is what gets touched.
					"[&_*]:pointer-events-none",
					"hover:bg-hover active:bg-active focus-visible:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]",
					isDragging && "bg-hover pointer-coarse:scale-105",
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
			{", "}
			{/* The face stands in for "you’ve", in the blue of the count. It is taller
			    than the text: the negative margin keeps the lines where they are. */}
			<span className="sr-only">you’ve</span>
			<PersonFace className="relative -top-[0.07em] -my-[0.3em] inline-block size-[1.4em] align-middle text-blue-500" />
			{" sent "}
			{monthIndex === DEFAULT_MONTH_INDEX && companies.length > 0 && (
				<>
					<CompanyInitials names={companies} />{" "}
				</>
			)}
			<MetricCountSlot
				count={known?.applications}
				ready={revealed >= 1}
				delayMs={SHIMMER_DELAY_MS[0]}
				reducedMotion={prefersReducedMotion ?? false}
				className="text-blue-500"
			>
				<NumberFlow
					value={current.applications}
					className="text-blue-500 tabular-nums"
					style={{ fontVariationSettings: fontWeights.semibold }}
				/>
			</MetricCountSlot>{" "}
			{current.applications === 1 ? "application" : "applications"}, landing{" "}
			<ResponseIcon className="inline-flex h-[0.95em] w-auto align-middle text-green-500" />{" "}
			<MetricCountSlot
				count={known?.responses}
				ready={revealed >= 2}
				delayMs={SHIMMER_DELAY_MS[1]}
				reducedMotion={prefersReducedMotion ?? false}
				className="text-green-500"
			>
				<MonthlyCount
					stats={stats}
					metric="responses"
					value={current.responses}
					y={reelY}
					className="text-green-500"
				/>
			</MetricCountSlot>{" "}
			{current.responses === 1 ? "response" : "responses"} and{" "}
			<InterviewsIcon className="inline-flex h-[1.05em] w-auto align-middle text-violet-500" />{" "}
			<MetricCountSlot
				count={known?.interviews}
				ready={revealed >= 3}
				delayMs={SHIMMER_DELAY_MS[2]}
				reducedMotion={prefersReducedMotion ?? false}
				className="text-violet-500"
			>
				<MonthlyCount
					stats={stats}
					metric="interviews"
					value={current.interviews}
					y={reelY}
					className="text-violet-500"
				/>
			</MetricCountSlot>{" "}
			{current.interviews === 1 ? "interview" : "interviews"}
			{revealed >= LOAD_RESOLVE_MS.length && attention && <>. {attention}</>}
		</p>
	);
}
