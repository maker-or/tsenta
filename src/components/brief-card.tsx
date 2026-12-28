import {
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
	BriefBanner,
	BriefCover,
	BriefSheet,
	Digest,
} from "@/components/morning-brief";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { useSidebar } from "@/components/ui/sidebar";
import type { BriefAsk } from "@/lib/brief-ask";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";
import type { BriefContent } from "../../convex/lib/brief";

/**
 * It crosses most of the screen, once a day, so it may take a little longer than the
 * rest of the app. In seconds.
 */
const MOTION = {
	open: { type: "spring", duration: 0.42, bounce: 0 },
	close: { duration: 0.28, ease: [0.32, 0.72, 0, 1] },
	/** The page behind clears while it lands. Fluid's dialog takes 0.16 for that. */
	clear: 0.15,
} as const;

export type Brief = {
	id: string;
	day: string;
	sandbox: boolean;
	content: BriefContent;
};

/**
 * The brief in miniature, with only its name on it. Pressed, it grows into the brief,
 * and closing the brief puts it back where it was.
 */
export function BriefCard({
	brief,
	defaultOpen = false,
	fullScreen,
	opens = false,
	onOpened,
	onAsk,
	banner = false,
	className,
}: {
	brief: Brief;
	defaultOpen?: boolean;
	/** Only for the components page. */
	fullScreen?: boolean;
	/** It was asked for from somewhere else, so it opens without a press on it. */
	opens?: boolean;
	onOpened?: () => void;
	onAsk: (ask: BriefAsk) => void;
	/** The wide one, at the top of the page on a phone. */
	banner?: boolean;
	className?: string;
}) {
	const still = useReducedMotion() ?? false;
	// Growing out of the small one redraws the whole screen on every frame, which a phone
	// can't keep up with. There it slides up in one piece, and the small one stays put.
	const slides = useSidebar().isMobile && !still;
	const [slide, setSlide] = useState<"in" | "out" | null>(null);
	const slot = useRef<HTMLSpanElement>(null);
	const from = useRef<DOMRect | null>(null);
	const timer = useRef<number>(undefined);
	const [open, setOpen] = useState(defaultOpen);
	/** It has left its place, or is still on its way back to it. */
	const [away, setAway] = useState(defaultOpen);
	/** From 0, small and in its place, to 1, open. */
	const flight = useMotionValue(defaultOpen ? 1 : 0);
	useEffect(() => () => window.clearTimeout(timer.current), []);

	function measure() {
		const rect = slot.current?.getBoundingClientRect();
		from.current = rect?.width ? rect : null;
		return from.current !== null && !still;
	}

	function show() {
		if (away) return;
		window.clearTimeout(timer.current);
		setOpen(true);
		setSlide(slides ? "in" : null);
		if (slides) from.current = null;
		if (slides || !measure()) {
			flight.jump(1);
			return;
		}
		setAway(true);
		flight.jump(0);
		animate(flight, 1, MOTION.open);
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: once each time it is asked for.
	useEffect(() => {
		// It has two places, and only one of them is on the page.
		if (!opens || !slot.current?.getBoundingClientRect().width) return;
		show();
		onOpened?.();
	}, [opens]);

	function hide() {
		window.clearTimeout(timer.current);
		if (slides) {
			setSlide("out");
			setAway(false);
			timer.current = window.setTimeout(
				() => setOpen(false),
				MOTION.clear * 1000,
			);
			return;
		}
		// Its place can have moved, or be gone, since it was opened.
		if (!measure()) {
			setOpen(false);
			setAway(false);
			return;
		}
		timer.current = window.setTimeout(
			() => setOpen(false),
			MOTION.clear * 1000,
		);
		animate(flight, 0, MOTION.close).then(() => setAway(false));
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (next) show();
				else hide();
			}}
		>
			<motion.span
				ref={slot}
				className={cn("block", className)}
				initial={defaultOpen ? false : { opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={spring.slow}
			>
				<DialogTrigger
					className={cn(
						"block w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--fluid-accent)] focus-visible:ring-offset-2",
						banner ? "rounded-3xl" : "rounded-xl",
						away && "opacity-0",
					)}
				>
					<motion.span
						className="block"
						whileHover={banner ? undefined : { scale: 1.02 }}
						whileTap={banner ? { scale: 0.98 } : undefined}
						transition={spring.moderate}
					>
						{banner ? <BriefBanner brief={brief} /> : <BriefCover />}
					</motion.span>
				</DialogTrigger>
			</motion.span>
			<BriefSheet
				day={brief.day}
				flight={flight}
				from={from}
				still={still}
				slide={slide}
				fullScreen={fullScreen}
			>
				<Digest
					content={brief.content}
					sandbox={brief.sandbox}
					onAsk={(ask) => {
						hide();
						onAsk(ask);
					}}
				/>
			</BriefSheet>
		</Dialog>
	);
}

/** Its place while it is being made, for someone who asked for it. */
export function BriefOnItsWay({
	banner,
	className,
}: {
	banner?: boolean;
	className?: string;
}) {
	return (
		<output
			className={cn(
				"block animate-pulse motion-reduce:animate-none",
				className,
			)}
		>
			{banner ? <BriefBanner /> : <BriefCover making />}
		</output>
	);
}
