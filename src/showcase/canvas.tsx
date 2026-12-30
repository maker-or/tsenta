import {
	animate,
	motion,
	useMotionTemplate,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useIcons } from "@/lib/icon-context";
import { spring } from "@/lib/springs";

const MARGIN = 56;
/** Room for the states on the right, when the window has any to spare. */
const PANEL = 320;
const MIN_SCALE = 0.1;
const MAX_SCALE = 3;
const DOTS = 24;
/** Less than this is a click, not a drag. */
const DRAG_PX = 4;
// The canvas can travel much further than a button does.
const TRAVEL = { ...spring.slow, duration: 0.45, bounce: 0 };

const clamp = (value: number, min: number, max: number) =>
	Math.min(max, Math.max(min, value));

function canScroll(from: EventTarget | null, until: Element) {
	let element = from instanceof Element ? from : null;
	while (element && element !== until) {
		if (
			element.scrollHeight > element.clientHeight + 1 &&
			/auto|scroll/.test(getComputedStyle(element).overflowY)
		) {
			return true;
		}
		element = element.parentElement;
	}
	return false;
}

/** An endless surface: drag or scroll to move, pinch or ⌘ scroll to zoom. */
export function Canvas({
	focused,
	onFocus,
	panel = PANEL,
	fit,
	children,
}: {
	focused: string | null;
	onFocus: (id: string | null) => void;
	/** Room kept free on the right of the selected one. */
	panel?: number;
	/** Shows all of the selected one, in the middle, on this share of the window. */
	fit?: number;
	children: ReactNode;
}) {
	const icons = useIcons();
	const reduced = useReducedMotion() ?? false;
	const root = useRef<HTMLDivElement>(null);
	const world = useRef<HTMLDivElement>(null);
	const x = useMotionValue(0);
	const y = useMotionValue(0);
	const scale = useMotionValue(1);
	const dots = useTransform(scale, (value) => {
		let gap = DOTS * value;
		while (gap < DOTS / 1.5) gap *= 2;
		return gap;
	});
	const dotSize = useMotionTemplate`${dots}px ${dots}px`;
	const dotPlace = useMotionTemplate`${x}px ${y}px`;
	const pick = useRef(onFocus);
	pick.current = onFocus;

	const show = useCallback(
		(id: string | null, instant = false) => {
			const area = root.current;
			const box = id
				? world.current?.querySelector<HTMLElement>(
						`[data-frame="${CSS.escape(id)}"]`,
					)
				: world.current;
			if (!area || !box) return;
			const width =
				area.clientWidth - (id && area.clientWidth >= 768 ? panel : 0);
			const height = area.clientHeight;
			const margin = Math.min(MARGIN, width * 0.05);
			const wide = (width - margin * 2) / box.offsetWidth;
			const tall = (height - margin * 2) / box.offsetHeight;
			const whole = id !== null && fit !== undefined;
			// Its name is above it, and would push it down from the middle.
			const name =
				whole && box.lastElementChild instanceof HTMLElement
					? box.offsetHeight - box.lastElementChild.offsetHeight
					: 0;
			const boxHeight = box.offsetHeight - name;
			// One component is shown at its real size.
			const to = whole
				? clamp(
						fit * Math.min(width / box.offsetWidth, height / boxHeight),
						MIN_SCALE,
						MAX_SCALE,
					)
				: clamp(id ? wide : Math.min(wide, tall), MIN_SCALE, 1);
			const left = id ? box.offsetLeft : 0;
			const top = id ? box.offsetTop + name : 0;
			// It may still be loading and grow, so it hangs from the top.
			const middle = (height - boxHeight * to) / 2;
			const start = whole ? middle : id ? MARGIN : Math.max(margin, middle);
			const places = [
				[scale, to],
				[x, (width - box.offsetWidth * to) / 2 - left * to],
				[y, start - top * to],
			] as const;
			for (const [value, place] of places) {
				if (instant || reduced) value.jump(place);
				else animate(value, place, TRAVEL);
			}
		},
		[fit, panel, reduced, scale, x, y],
	);

	const zoomAt = useCallback(
		(clientX: number, clientY: number, by: number) => {
			const { left, top } = root.current?.getBoundingClientRect() ?? {
				left: 0,
				top: 0,
			};
			const from = scale.get();
			const to = clamp(from * by, MIN_SCALE, MAX_SCALE);
			const atX = clientX - left;
			const atY = clientY - top;
			x.jump(atX - ((atX - x.get()) * to) / from);
			y.jump(atY - ((atY - y.get()) * to) / from);
			scale.jump(to);
		},
		[scale, x, y],
	);

	/** Undefined until something was shown: that is put in place without travelling. */
	const shown = useRef<string | null>(undefined);
	useEffect(() => {
		show(focused, shown.current === undefined || shown.current === focused);
		shown.current = focused;
		const again = () => show(focused, true);
		window.addEventListener("resize", again);
		// Going from desktop to phone width leaves it off to one side.
		const box = world.current?.querySelector<HTMLElement>(
			`[data-frame="${CSS.escape(focused ?? "")}"]`,
		);
		let width = box?.offsetWidth;
		const observer = new ResizeObserver(() => {
			if (box?.offsetWidth === width) return;
			width = box?.offsetWidth;
			show(focused);
		});
		if (box) observer.observe(box);
		return () => {
			window.removeEventListener("resize", again);
			observer.disconnect();
		};
	}, [focused, show]);

	// Not React's handlers: those also hear menus that a component opens elsewhere on
	// the page, and can't stop the page from zooming.
	useEffect(() => {
		const area = root.current;
		if (!area) return;
		const down = new Map<number, { x: number; y: number }>();
		let travelled = 0;
		/** Taking hold of the canvas ends a move that is still going. */
		function hold() {
			for (const value of [x, y, scale]) value.stop();
		}

		function onWheel(event: WheelEvent) {
			const zooming = event.ctrlKey || event.metaKey;
			if (!zooming && area && canScroll(event.target, area)) return;
			event.preventDefault();
			hold();
			if (zooming) {
				const by = Math.exp(-clamp(event.deltaY, -30, 30) * 0.01);
				zoomAt(event.clientX, event.clientY, by);
			} else {
				x.jump(x.get() - event.deltaX);
				y.jump(y.get() - event.deltaY);
			}
		}
		function onDown(event: PointerEvent) {
			const target = event.target as Element;
			// The component in focus, and the buttons, take their own presses.
			if (event.button !== 0 || target.closest("[data-live], button")) return;
			if (!down.size) travelled = 0;
			hold();
			down.set(event.pointerId, { x: event.clientX, y: event.clientY });
		}
		function onMove(event: PointerEvent) {
			const was = down.get(event.pointerId);
			if (!was) return;
			const now = { x: event.clientX, y: event.clientY };
			travelled += Math.hypot(now.x - was.x, now.y - was.y);
			down.set(event.pointerId, now);
			const other = [...down].find(([id]) => id !== event.pointerId)?.[1];
			if (other) {
				const before = Math.hypot(was.x - other.x, was.y - other.y);
				const after = Math.hypot(now.x - other.x, now.y - other.y);
				if (before) zoomAt(other.x, other.y, after / before);
			} else if (travelled > DRAG_PX) {
				area?.setPointerCapture(event.pointerId);
				x.jump(x.get() + now.x - was.x);
				y.jump(y.get() + now.y - was.y);
			}
		}
		function onUp(event: PointerEvent) {
			if (!down.delete(event.pointerId) || down.size) return;
			if (event.type === "pointercancel" || travelled > DRAG_PX) return;
			const frame = (event.target as Element).closest<HTMLElement>(
				"[data-frame]",
			);
			pick.current(frame?.dataset.frame ?? null);
		}
		area.addEventListener("wheel", onWheel, { passive: false });
		area.addEventListener("pointerdown", onDown);
		area.addEventListener("pointermove", onMove);
		area.addEventListener("pointerup", onUp);
		area.addEventListener("pointercancel", onUp);
		return () => {
			area.removeEventListener("wheel", onWheel);
			area.removeEventListener("pointerdown", onDown);
			area.removeEventListener("pointermove", onMove);
			area.removeEventListener("pointerup", onUp);
			area.removeEventListener("pointercancel", onUp);
		};
	}, [scale, x, y, zoomAt]);

	function zoomBy(by: number) {
		const { innerWidth, innerHeight } = window;
		zoomAt(innerWidth / 2, innerHeight / 2, by);
	}
	const Plus = icons.plus;
	const Minus = icons.minus;

	return (
		<main
			ref={root}
			className="fixed inset-0 cursor-grab touch-none overflow-clip bg-neutral-300 dark:bg-black active:cursor-grabbing"
		>
			<motion.div
				aria-hidden="true"
				className="absolute inset-0 bg-[radial-gradient(circle,var(--color-neutral-400)_1px,transparent_1px)] dark:bg-[radial-gradient(circle,var(--color-neutral-700)_1px,transparent_1px)]"
				style={{ backgroundSize: dotSize, backgroundPosition: dotPlace }}
			/>
			{/* The rest goes darker, so the selected one is on top. */}
			<motion.div
				aria-hidden="true"
				className="absolute inset-0 bg-black/55"
				initial={false}
				animate={{ opacity: focused ? 1 : 0 }}
				transition={spring.slow}
			/>
			<motion.div
				ref={world}
				className="absolute top-0 left-0 w-max"
				style={{ x, y, scale, transformOrigin: "0 0" }}
			>
				{children}
			</motion.div>
			{/* It would lie over the selected one. Closing that, or pressing beside it, shows
			    all again. */}
			<motion.div
				inert={focused !== null}
				initial={false}
				animate={{ opacity: focused ? 0 : 1 }}
				transition={focused ? spring.slow.exit : spring.slow}
				className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-4 flex cursor-auto items-center gap-1 rounded-full border border-border bg-surface-1 p-1 shadow-surface-4"
			>
				<Button
					variant="ghost"
					size="icon-compact"
					aria-label="Zoom out"
					onClick={() => zoomBy(1 / 1.25)}
				>
					<Minus size={16} />
				</Button>
				<Button
					variant="ghost"
					size="icon-compact"
					aria-label="Zoom in"
					onClick={() => zoomBy(1.25)}
				>
					<Plus size={16} />
				</Button>
				<Button
					variant="ghost"
					size="compact"
					onClick={() => {
						onFocus(null);
						show(null);
					}}
				>
					Show all
				</Button>
			</motion.div>
		</main>
	);
}
