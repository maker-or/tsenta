import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { CarouselDots } from "@/components/ui/carousel-dots";
import { Elevated } from "@/lib/elevated";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { useShape } from "@/lib/shape-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

export type CoachMarkSide = "bottom" | "top" | "right" | "left";

export interface CoachMarkStep {
	id: string;
	/** CSS selector for the target element on the page. */
	selector: string;
	title: string;
	body: string;
	/** Space between the target bounds and the spotlight cutout, in px. */
	padding?: number;
	/** Corner radius for the spotlight cutout, in px. */
	radius?: number;
	/** Preferred side for the floating card. Falls back when tight. */
	side?: CoachMarkSide;
}

/** Short walkthrough covering the main parts of the dashboard. */
export const HOME_TOUR_STEPS: readonly CoachMarkStep[] = [
	{
		id: "summary",
		selector: '[data-tour="summary"]',
		title: "Your progress",
		body: "Track applications, responses, and interviews by month. Scroll or drag the month to look back.",
		padding: 10,
		radius: 20,
		side: "bottom",
	},
	{
		id: "composer",
		selector: '[data-tour="composer"]',
		title: "Ask Mochi",
		body: "Describe the role you want to find matching jobs, draft outreach notes, or get help with your search.",
		padding: 6,
		radius: 32,
		side: "bottom",
	},
	{
		id: "matches",
		selector: '[data-tour="matches"]',
		title: "Top matches",
		body: "Open any role to see why it fits and apply. Nothing is ever sent without your approval.",
		padding: 10,
		radius: 24,
		side: "top",
	},
	{
		id: "logo",
		selector: '[data-tour="logo"]',
		title: "Brief & tour",
		body: "Open your morning brief, switch between live and dummy data, or replay this walkthrough anytime.",
		padding: 6,
		radius: 16,
		side: "right",
	},
];

interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

const GAP = 14;
const VIEWPORT_MARGIN = 16;
const DEFAULT_CARD_SIZE = { width: 320, height: 156 };
const CARD_TRANSITION = { ...spring.moderate };
const SPOTLIGHT_TRANSITION = { ...spring.slow };
const STILL = { duration: 0 };

function findVisibleElement(selector: string): HTMLElement | null {
	const element = document.querySelector<HTMLElement>(selector);
	if (!element) return null;
	const rect = element.getBoundingClientRect();
	if (rect.width === 0 || rect.height === 0) return null;
	const style = window.getComputedStyle(element);
	if (style.display === "none" || style.visibility === "hidden") return null;
	return element;
}

function measureSpotlight(element: HTMLElement, padding: number): Rect {
	const r = element.getBoundingClientRect();
	const x = Math.max(4, r.left - padding);
	const y = Math.max(4, r.top - padding);
	const right = Math.min(window.innerWidth - 4, r.right + padding);
	const bottom = Math.min(window.innerHeight - 4, r.bottom + padding);
	return {
		x,
		y,
		width: Math.max(0, right - x),
		height: Math.max(0, bottom - y),
	};
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), Math.max(min, max));
}

function placeCard(
	target: Rect,
	card: { width: number; height: number },
	preferred: CoachMarkSide = "bottom",
) {
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const order: CoachMarkSide[] = [
		preferred,
		...(["bottom", "top", "right", "left"] as const).filter(
			(side) => side !== preferred,
		),
	];

	const fits = (side: CoachMarkSide) => {
		if (side === "bottom") {
			return (
				target.y + target.height + GAP + card.height <= vh - VIEWPORT_MARGIN
			);
		}
		if (side === "top") {
			return target.y - GAP - card.height >= VIEWPORT_MARGIN;
		}
		if (side === "right") {
			return target.x + target.width + GAP + card.width <= vw - VIEWPORT_MARGIN;
		}
		return target.x - GAP - card.width >= VIEWPORT_MARGIN;
	};

	const side = order.find(fits) ?? preferred;
	const centeredX = target.x + target.width / 2 - card.width / 2;
	const centeredY = target.y + target.height / 2 - card.height / 2;

	let x = centeredX;
	let y = target.y + target.height + GAP;
	if (side === "top") {
		y = target.y - card.height - GAP;
	} else if (side === "right") {
		x = target.x + target.width + GAP;
		y = centeredY;
	} else if (side === "left") {
		x = target.x - card.width - GAP;
		y = centeredY;
	}

	return {
		x: clamp(x, VIEWPORT_MARGIN, vw - card.width - VIEWPORT_MARGIN),
		y: clamp(y, VIEWPORT_MARGIN, vh - card.height - VIEWPORT_MARGIN),
	};
}

export function CoachMarks({
	open,
	steps,
	onClose,
}: {
	open: boolean;
	steps: readonly CoachMarkStep[];
	onClose: (reason: "complete" | "dismiss") => void;
}) {
	const icons = useIcons();
	const CloseIcon = icons.x;
	const shape = useShape();
	const { size } = useSizeContext();
	const reduced = useReducedMotion() ?? false;
	const maskId = useId();
	const titleId = useId();
	const bodyId = useId();

	const cardRef = useRef<HTMLDivElement>(null);
	const primaryRef = useRef<HTMLButtonElement>(null);
	const returnFocusRef = useRef<HTMLElement | null>(null);
	const [activeSteps, setActiveSteps] = useState<CoachMarkStep[]>([]);
	const [index, setIndex] = useState(0);
	const [targetRect, setTargetRect] = useState<Rect | null>(null);
	const [cardSize, setCardSize] = useState(DEFAULT_CARD_SIZE);

	const step = activeSteps[index];
	const hasTarget = targetRect !== null;
	const isLast = index === activeSteps.length - 1;

	const finish = useCallback(
		(reason: "complete" | "dismiss") => {
			onClose(reason);
		},
		[onClose],
	);

	// Resolve which steps actually have visible targets when opening.
	useEffect(() => {
		if (!open) {
			setActiveSteps([]);
			setTargetRect(null);
			setIndex(0);
			return;
		}
		returnFocusRef.current =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null;
		const visible = steps.filter(
			(s) => findVisibleElement(s.selector) !== null,
		);
		if (visible.length === 0) {
			onClose("dismiss");
			return;
		}
		setActiveSteps(visible);
		setIndex(0);
	}, [open, steps, onClose]);

	// Restore focus when the tour closes.
	useEffect(() => {
		if (open) return;
		const previous = returnFocusRef.current;
		if (!previous) return;
		returnFocusRef.current = null;
		if (previous.isConnected) {
			previous.focus({ preventScroll: true });
		}
	}, [open]);

	// Measure the current target and keep it in view.
	useLayoutEffect(() => {
		if (!open || !step) return;
		const element = findVisibleElement(step.selector);
		if (!element) return;

		const padding = step.padding ?? 8;
		const rect = element.getBoundingClientRect();
		const outOfView =
			rect.top < VIEWPORT_MARGIN + 24 ||
			rect.bottom > window.innerHeight - VIEWPORT_MARGIN - 24;
		if (outOfView) {
			element.scrollIntoView({
				behavior: reduced ? "instant" : "smooth",
				block: "center",
			});
		}

		let frame = 0;
		const update = () => {
			frame = 0;
			const current = findVisibleElement(step.selector);
			if (!current) return;
			setTargetRect(measureSpotlight(current, padding));
		};
		const schedule = () => {
			if (frame) return;
			frame = window.requestAnimationFrame(update);
		};

		update();
		const observer = new ResizeObserver(schedule);
		observer.observe(element);
		window.addEventListener("resize", schedule);
		window.addEventListener("scroll", schedule, {
			capture: true,
			passive: true,
		});
		return () => {
			if (frame) window.cancelAnimationFrame(frame);
			observer.disconnect();
			window.removeEventListener("resize", schedule);
			window.removeEventListener("scroll", schedule, { capture: true });
		};
	}, [open, step, reduced]);

	// Track the floating card size so placement clamps accurately.
	useLayoutEffect(() => {
		if (!open || !hasTarget || !cardRef.current) return;
		const el = cardRef.current;
		const read = () => {
			setCardSize({ width: el.offsetWidth, height: el.offsetHeight });
		};
		read();
		const observer = new ResizeObserver(read);
		observer.observe(el);
		return () => observer.disconnect();
	}, [open, hasTarget]);

	// Focus the primary action button once the card is mounted.
	useEffect(() => {
		if (!open || !hasTarget) return;
		const timer = window.setTimeout(() => {
			primaryRef.current?.focus({ preventScroll: true });
		}, 40);
		return () => window.clearTimeout(timer);
	}, [open, hasTarget]);

	// Keyboard navigation: Escape closes, Left/Right moves between steps.
	useEffect(() => {
		if (!open || activeSteps.length === 0) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				finish("dismiss");
				return;
			}
			if (event.key === "ArrowRight" && index < activeSteps.length - 1) {
				event.preventDefault();
				setIndex((i) => Math.min(activeSteps.length - 1, i + 1));
				return;
			}
			if (event.key === "ArrowLeft" && index > 0) {
				event.preventDefault();
				setIndex((i) => Math.max(0, i - 1));
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [open, activeSteps.length, index, finish]);

	const position = useMemo(
		() => (targetRect ? placeCard(targetRect, cardSize, step?.side) : null),
		[targetRect, cardSize, step?.side],
	);

	if (typeof document === "undefined") return null;

	const show = open && Boolean(step && targetRect && position);
	const radius = step?.radius ?? 20;

	return createPortal(
		<AnimatePresence>
			{show && step && targetRect && position && (
				<motion.div
					key="coach-marks-root"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0, transition: spring.fast.exit }}
					transition={reduced ? spring.fast : spring.moderate}
					className="fixed inset-0 z-50"
				>
					{/* Dimmed backdrop with a rounded spotlight cutout. Clicking outside the card closes. */}
					<svg
						aria-hidden="true"
						onClick={() => finish("dismiss")}
						className="fixed inset-0 h-full w-full cursor-pointer"
					>
						<defs>
							<mask id={maskId}>
								<rect width="100%" height="100%" fill="white" />
								<motion.rect
									fill="black"
									initial={false}
									animate={{
										x: targetRect.x,
										y: targetRect.y,
										width: targetRect.width,
										height: targetRect.height,
										rx: radius,
										ry: radius,
									}}
									transition={reduced ? STILL : SPOTLIGHT_TRANSITION}
								/>
							</mask>
						</defs>
						<rect
							width="100%"
							height="100%"
							mask={`url(#${maskId})`}
							className="fill-black/32 dark:fill-black/56"
						/>
						<motion.rect
							fill="none"
							stroke="var(--foreground)"
							strokeOpacity={0.22}
							strokeWidth={1.5}
							initial={false}
							animate={{
								x: targetRect.x,
								y: targetRect.y,
								width: targetRect.width,
								height: targetRect.height,
								rx: radius,
								ry: radius,
							}}
							transition={reduced ? STILL : SPOTLIGHT_TRANSITION}
						/>
					</svg>

					{/* Absorb clicks inside the spotlight cutout so navigation doesn't fire mid-tour. */}
					<button
						type="button"
						tabIndex={-1}
						aria-label="Close walkthrough"
						onClick={() => finish("dismiss")}
						className="fixed border-0 bg-transparent p-0"
						style={{
							left: targetRect.x,
							top: targetRect.y,
							width: targetRect.width,
							height: targetRect.height,
						}}
					/>

					{/* Floating coach mark card, positioned purely with transform. */}
					<motion.div
						ref={cardRef}
						role="dialog"
						aria-modal="true"
						aria-labelledby={titleId}
						aria-describedby={bodyId}
						initial={{
							opacity: 0,
							scale: reduced ? 1 : 0.96,
							x: position.x,
							y: position.y,
						}}
						animate={{ opacity: 1, scale: 1, x: position.x, y: position.y }}
						exit={{
							opacity: 0,
							scale: reduced ? 1 : 0.96,
							transition: spring.fast.exit,
						}}
						transition={reduced ? spring.fast : CARD_TRANSITION}
						className="fixed top-0 left-0 will-change-transform"
					>
						<Elevated
							offset={2}
							shadowLevel={4}
							className={cn(
								shape.container,
								"w-[min(320px,calc(100vw-32px))] border border-border p-4",
							)}
						>
							<AnimatePresence mode="wait" initial={false}>
								<motion.div
									key={step.id}
									initial={{ opacity: 0, y: reduced ? 0 : 4 }}
									animate={{ opacity: 1, y: 0 }}
									exit={{
										opacity: 0,
										y: reduced ? 0 : -4,
										transition: spring.fast.exit,
									}}
									transition={spring.fast}
								>
									<div className="flex items-start justify-between gap-2">
										<h2
											id={titleId}
											className={cn(
												typeClass("subtitle", size),
												"text-foreground",
											)}
											style={{ fontVariationSettings: fontWeights.semibold }}
										>
											{step.title}
										</h2>
										<Button
											variant="ghost"
											size="icon-compact"
											aria-label="Close walkthrough"
											onClick={() => finish("dismiss")}
											className="-mt-1 -mr-1 shrink-0"
										>
											<CloseIcon size={14} />
										</Button>
									</div>
									<p
										id={bodyId}
										className={cn(
											typeClass("body", size),
											"mt-1.5 text-muted-foreground",
										)}
										style={{ fontVariationSettings: fontWeights.normal }}
									>
										{step.body}
									</p>
								</motion.div>
							</AnimatePresence>

							<div className="mt-4 flex items-center justify-between gap-3">
								<CarouselDots
									count={activeSteps.length}
									value={index}
									onValueChange={setIndex}
									getLabel={(i) =>
										`Go to step ${i + 1}: ${activeSteps[i].title}`
									}
								/>
								<div className="flex items-center gap-1.5">
									{index > 0 && (
										<Button
											variant="ghost"
											size="compact"
											onClick={() => setIndex((i) => Math.max(0, i - 1))}
										>
											Back
										</Button>
									)}
									<Button
										ref={primaryRef}
										variant="primary"
										size="compact"
										onClick={() => {
											if (isLast) finish("complete");
											else
												setIndex((i) =>
													Math.min(activeSteps.length - 1, i + 1),
												);
										}}
									>
										{isLast ? "Done" : "Next"}
									</Button>
								</div>
							</div>
						</Elevated>
					</motion.div>
				</motion.div>
			)}
		</AnimatePresence>,
		document.body,
	);
}
