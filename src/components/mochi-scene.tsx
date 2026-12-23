import { motion, useReducedMotion } from "motion/react";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { MochiPicture, type MochiPose } from "@/components/mochi-picture";
import { TsentaMark } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

type Kind =
	| "lost"
	| "offline"
	| "closed"
	| "unsupported"
	| "missing"
	| "coins"
	| "stopped"
	| "busy"
	| "failed"
	| "silent"
	| "over"
	| "crashed"
	| "torn"
	| "waiting"
	| "done";
type Scene = {
	kind: Kind;
	/** In place of the usual words, where there is more to say. */
	text?: string;
	/** Why, in smaller words under it. */
	note?: string;
	/** What the button says. Without one there is nothing to press. */
	action?: string;
	onAction?: () => unknown;
};

/** How something in a row asks for a scene. */
const RowContext = createContext<((scene: Scene) => () => void) | null>(null);
export const SceneRowProvider = RowContext.Provider;

/**
 * For the row Mochi speaks in: the scene anything in it asks for. The row then shows
 * only that, starting from the picture of Mochi that is already there.
 */
export function useSceneRow() {
	const [all, setAll] = useState<Scene[]>([]);
	const report = useCallback((scene: Scene) => {
		setAll((old) => [...old, scene]);
		return () => setAll((old) => old.filter((other) => other !== scene));
	}, []);
	return {
		report,
		scene: all.find(({ action }) => action) ?? all.at(0) ?? null,
	};
}

/** Mochi's ink once it has lost its color. The mark and the line share it. */
const INK = "text-[#212b27] dark:text-[#d5d9d7]";

function Dashes({ delay }: { delay: number }) {
	const still = useReducedMotion();
	return (
		<motion.svg
			aria-hidden="true"
			className="h-1 min-w-0 flex-1"
			initial={still ? false : { clipPath: "inset(0 100% 0 0)" }}
			animate={{ clipPath: "inset(0 0% 0 0)" }}
			transition={{ ...spring.slow, bounce: 0, delay }}
		>
			<line
				x1="1.5"
				x2="100%"
				y1="2"
				y2="2"
				stroke="currentColor"
				strokeWidth="2.25"
				strokeLinecap="round"
				strokeDasharray="4 5.5"
			/>
		</motion.svg>
	);
}

/** From Mochi's picture to Tsenta's mark: a line that doesn't get through. */
function LostLine() {
	const still = useReducedMotion();
	return (
		<div className={cn("flex w-44 items-center gap-1 self-stretch", INK)}>
			<Dashes delay={0.1} />
			<motion.svg
				aria-hidden="true"
				viewBox="0 0 14 18"
				className="h-[18px] w-3.5 shrink-0"
				initial={still ? false : { opacity: 0, scale: 0.6 }}
				animate={{ opacity: 1, scale: 1 }}
				transition={{ ...spring.slow, delay: 0.28 }}
			>
				<path
					d="M2 2l10 14M12 2L2 16"
					stroke="currentColor"
					strokeWidth="2.75"
					strokeLinecap="round"
				/>
			</motion.svg>
			<Dashes delay={0.38} />
			<motion.span
				className="shrink-0"
				initial={still ? false : { opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={spring.slow}
			>
				<TsentaMark className="h-10 w-11 md:h-11 md:w-12" />
			</motion.span>
		</div>
	);
}

/**
 * Mochi's arm, holding up a magnifying glass with nothing good in it. Drawn at the
 * scale of Mochi's picture and right against it, so the arm grows out of the body.
 */
function EmptySearch() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 92 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[92/130] w-[37.5px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[44.3px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<g className="origin-[20px_90px] animate-mochi-swing motion-reduce:animate-none">
				<path strokeWidth="9" d="M14 104 38 66" />
				<circle
					cx="54"
					cy="42"
					r="27"
					className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
					strokeWidth="7"
				/>
				<path strokeWidth="7" d="M45 33l18 18M63 33 45 51" />
				<path
					className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
					strokeWidth="6"
					d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
				/>
			</g>
		</svg>
	);
}

/** Mochi's arm, holding up a padlock that is shut. */
function ShutPadlock() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 92 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[92/130] w-[37.5px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[44.3px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<g className="origin-[24px_90px] animate-mochi-swing motion-reduce:animate-none">
				<path strokeWidth="8" d="M36 44c-2-16 2-29 18-29s20 13 18 29" />
				<path
					className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
					strokeWidth="7"
					d="M27 45c18-2 36-2 54 0 2 14 2 27 0 40-18 2-36 2-54 0-2-13-2-26 0-40Z"
				/>
				<path fill="currentColor" strokeWidth="4" d="M54 58a4 4 0 1 0 .1 0Z" />
				<path strokeWidth="6" d="M54 65v8" />
			</g>
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi's arm again, holding up a stop sign with the composer's stop button on it. */
function StopSign() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 92 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[92/130] w-[37.5px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[44.3px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<path strokeWidth="8" d="M18 106 38 58" />
			<g className="fill-[#c4c4c4] dark:fill-[#d5d9d7]">
				<path
					strokeWidth="7"
					d="M39 9c9-1 17-1 25 1l17 17c2 8 2 16 0 25L64 69c-8 2-16 2-25 0L22 52c-2-9-2-17 0-25Z"
				/>
				<path
					strokeWidth="6"
					d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
				/>
			</g>
			<path
				fill="currentColor"
				strokeWidth="5"
				d="M43 31c6-1 11-1 17 0 1 6 1 11 0 17-6 1-11 1-17 0-1-6-1-11 0-17Z"
			/>
		</svg>
	);
}

/** Mochi's arm once more, with a page that came apart before it could be read. */
function TornPage() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 112 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[112/130] w-[45.6px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[54px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<g className="fill-[#f4f5f4]" strokeWidth="6">
				<path d="M14 17c10-2 20-2 30-2l-7 18 12 11-12 13 9 13-4 16c-9 1-18 1-28 0-2-23-2-46 0-69Z" />
				<g className="origin-[80px_90px] animate-mochi-swing motion-reduce:animate-none">
					<path d="M67 17c10-2 20-1 30 1 3 23 3 46 0 68-11 2-21 2-31 1l5-16-9-13 12-13-12-11Z" />
					<path strokeWidth="5" d="M80 36h7M85 52h3M81 68h7" />
				</g>
				<path strokeWidth="5" d="M24 34h4M24 49h10M24 64h4" />
			</g>
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi's arm under more messages than anyone could answer at once. */
function PiledMessages() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 128 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[128/130] w-[52px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[61.6px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<g className="fill-[#f4f5f4]" strokeWidth="6">
				<path d="M34 100c-8-1-10-5-10-13 0-9 3-13 12-13 22-1 44-1 66 0 9 0 12 4 12 13s-3 13-12 13H70l-10 12-3-12Z" />
				<path d="M56 68c-9 0-12-4-12-12s3-12 12-12c18-1 36-1 54 0 9 0 12 4 12 12s-3 12-12 12Z" />
				<g className="origin-[62px_38px] animate-mochi-swing motion-reduce:animate-none">
					<path d="M34 38c-8 0-11-4-11-12s3-12 11-12c18-1 36-1 54 0 8 0 11 4 11 12s-3 12-11 12Z" />
					<path strokeWidth="7" d="M46 26h.1M61 26h.1M76 26h.1" />
				</g>
			</g>
			<path strokeWidth="5" d="M62 56h42M44 87h50" />
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi's arm, holding a plug that has come out of its socket. */
function PulledPlug() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 128 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[128/130] w-[52px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[61.6px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<path strokeWidth="6" d="M34 52C14 52 4 62 14 74s8 40 26 44 26-8 40-2" />
			<g className="origin-[24px_90px] animate-mochi-swing motion-reduce:animate-none">
				<path strokeWidth="6" d="M66 43h13M66 61h13" />
				<path
					className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
					strokeWidth="6"
					d="M34 38c10-6 21-7 32-6v40c-11 1-22 0-32-6-3-9-3-19 0-28Z"
				/>
			</g>
			<path strokeWidth="5" d="M88 34l6-10M92 52h11M88 70l6 10" />
			<path
				className="fill-[#f4f5f4]"
				strokeWidth="6"
				d="M112 26c5-1 9-1 14 0v52c-5 1-9 1-14 0-1-17-1-35 0-52Z"
			/>
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi's arm, holding up a speech bubble with no words in it. */
function EmptyBubble() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 118 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[118/130] w-[48px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[56.8px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<g className="origin-[24px_90px] animate-mochi-swing motion-reduce:animate-none">
				<path
					className="fill-[#f4f5f4]"
					strokeWidth="6"
					d="M42 14c20-2 38-2 56 0 9 1 12 6 13 14 1 9 1 17 0 26-1 8-5 12-13 13-14 1-28 2-42 1L36 84l2-18c-7-2-10-6-11-12-1-9-1-17 0-26 1-8 6-13 15-14Z"
				/>
			</g>
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi's arm, holding the bill for a chat: long, and it ends in money. */
function LongBill() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 112 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[112/130] w-[45.6px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[54px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<g className="origin-[24px_90px] animate-mochi-swing motion-reduce:animate-none">
				<path
					className="fill-[#f4f5f4]"
					strokeWidth="6"
					d="M27 8c20-2 40-2 60 0 2 40 2 79 0 118l-10-8-10 8-10-8-10 8-10-8-10 8c-2-39-2-78 0-118Z"
				/>
				<path strokeWidth="5" d="M40 24h20M72 24h3M40 38h14M72 38h3" />
				<path strokeWidth="5" d="M40 52h35" />
				<path
					strokeWidth="6"
					d="M67 72c-6-5-18-4-18 4 0 9 18 5 18 14 0 8-13 9-19 3M58 64v39"
				/>
			</g>
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi's arm, just after throwing a paper plane that went straight into the ground. */
function CrashedPlane() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 128 130"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[128/130] w-[52px] text-[#212b27] dark:text-[#8b9490] shrink-0 overflow-visible md:-ml-3 md:w-[61.6px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				className="stroke-[#c4c4c4] dark:stroke-[#d5d9d7]"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<path
				strokeWidth="5"
				strokeDasharray="1 11"
				d="M32 68C34 40 48 20 66 20c14 0 20 10 20 24"
			/>
			<g className="origin-[88px_128px] animate-mochi-swing motion-reduce:animate-none">
				<g className="fill-[#f4f5f4]" strokeWidth="6">
					<path d="M88 126 50 72l28-6Z" />
					<path d="M88 126 94 62l30 2Z" />
					<path
						className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
						d="M88 126 78 66l8 8 8-12Z"
					/>
				</g>
			</g>
			<path strokeWidth="6" d="M54 130h68" />
			<path strokeWidth="5" d="m66 118-8-6M110 118l8-6" />
			<path
				className="fill-[#c4c4c4] dark:fill-[#d5d9d7]"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** Mochi out fishing, in color since nothing is wrong: nothing on the hook yet. */
function EmptyHook() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 128 130"
			fill="none"
			stroke="#1f9d74"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="-ml-2.5 aspect-[128/130] w-[52px] shrink-0 overflow-visible md:-ml-3 md:w-[61.6px]"
		>
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path
				stroke="#d5f2e5"
				strokeWidth="12"
				d="M-18 100C-2 103 12 100 19 92"
			/>
			<path strokeWidth="7" d="M12 108C34 74 62 38 98 20" />
			<g className="origin-[98px_20px] animate-mochi-swing motion-reduce:animate-none">
				<path strokeWidth="3" d="M98 20v46" />
				<circle cx="98" cy="60" r="7" fill="#d5f2e5" strokeWidth="4" />
				<path strokeWidth="5" d="M98 69v26c0 13-19 13-19 0v-3l7 5" />
			</g>
			<path
				strokeWidth="5"
				d="M52 130c6-6 12-6 18 0s12 6 18 0 12-6 18 0 12 6 18 0"
			/>
			<path
				fill="#d5f2e5"
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</svg>
	);
}

/** An open treasure chest with nothing in it, and the last two coins on the ground. */
function EmptyChest() {
	return (
		<svg
			aria-hidden="true"
			viewBox="-16 10 160 130"
			fill="#ffd45e"
			stroke="#9a6206"
			strokeWidth="6"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="w-[65px] shrink-0 overflow-visible md:w-[77px]"
		>
			<path d="M20 74c-3-20-1-37 11-41 20-3 44-3 64 0 12 4 14 21 11 41Z" />
			<path
				fill="#c98a1b"
				d="M31 74c-2-14-1-24 5-27 17-2 37-2 54 0 6 3 7 13 5 27Z"
			/>
			<path fill="#5a3904" d="M14 74c32-2 66-2 98 0l-6 16H20Z" />
			<path d="M17 89c30-2 62-2 92 0 2 15 1 29-2 43-29 2-59 2-88 0-3-14-4-28-2-43Z" />
			<path fill="none" d="M36 90v42M90 90v42" />
			<path fill="#fff3c9" d="M54 87h18v15c0 5-4 8-9 8s-9-3-9-8Z" />
			<ellipse cx="-2" cy="132" rx="11" ry="5.5" strokeWidth="5" />
			<circle cx="128" cy="125" r="11" strokeWidth="5" />
			<path fill="none" strokeWidth="4" d="M128 121v8" />
		</svg>
	);
}

// Around where Mochi's picture ends: [x, y, turn, color].
const CONFETTI = [
	[10, 40, 20, "#1f9d74"],
	[30, 18, -30, "#ffc53d"],
	[26, 70, 50, "#8b5cf6"],
	[52, 44, 10, "#93d3b9"],
	[62, 16, 65, "#4169f5"],
	[54, 88, -15, "#ffc53d"],
	[80, 62, 35, "#1f9d74"],
	[84, 30, -50, "#8b5cf6"],
	[14, 104, -40, "#4169f5"],
	[82, 108, 25, "#93d3b9"],
] as const;

/** Confetti, thrown from Mochi once. */
function Confetti() {
	const still = useReducedMotion();
	return (
		<svg
			aria-hidden="true"
			viewBox="0 10 92 130"
			className="aspect-[92/130] w-[37.5px] shrink-0 overflow-visible md:w-[44.3px]"
		>
			{CONFETTI.map(([x, y, turn, color], index) => (
				<motion.g
					key={`${x}-${y}`}
					initial={still ? false : { opacity: 0, x: -10, y: 90 }}
					animate={{ opacity: 1, x, y }}
					transition={{ ...spring.slow, delay: index * 0.02 }}
				>
					<rect
						x="-4"
						y="-7"
						width="8"
						height="14"
						rx="3"
						fill={color}
						transform={`rotate(${turn})`}
					/>
				</motion.g>
			))}
		</svg>
	);
}

const SCENES: Record<
	Kind,
	{
		pose: MochiPose;
		text: string;
		picture: () => ReactNode;
		/** The picture says it all, so only screen readers get the words. */
		wordless?: boolean;
		/** The words go under the picture, and not after it. */
		below?: boolean;
	}
> = {
	lost: {
		pose: "gray",
		text: "Could not reach Tsenta",
		picture: LostLine,
		below: true,
	},
	// Our own server, and not only Tsenta.
	offline: {
		pose: "gray",
		text: "Can’t connect right now",
		picture: LostLine,
		below: true,
	},
	missing: {
		pose: "looking",
		text: "This page doesn’t exist",
		picture: EmptySearch,
	},
	done: {
		pose: "usual",
		text: "You’ve been through them all",
		picture: Confetti,
	},
	closed: {
		pose: "looking",
		text: "This job is closed",
		picture: ShutPadlock,
	},
	unsupported: {
		pose: "looking",
		text: "Tsenta doesn’t support this site",
		picture: EmptySearch,
	},
	coins: {
		pose: "pirate",
		text: "You ran out of coins",
		picture: EmptyChest,
	},
	stopped: {
		pose: "looking",
		text: "You stopped this reply",
		picture: StopSign,
	},
	busy: {
		pose: "looking",
		text: "Mochi has too many messages right now. Try again in a minute.",
		picture: PiledMessages,
		wordless: true,
	},
	failed: {
		pose: "looking",
		text: "Something went wrong",
		picture: PulledPlug,
	},
	silent: {
		pose: "looking",
		text: "No reply came back",
		picture: EmptyBubble,
	},
	// An application that never started.
	crashed: {
		pose: "looking",
		text: "Something went wrong",
		picture: CrashedPlane,
	},
	over: {
		pose: "looking",
		text: "This chat is over",
		picture: LongBill,
	},
	torn: {
		pose: "looking",
		text: "This didn’t load",
		picture: TornPage,
	},
	waiting: {
		pose: "usual",
		text: "Nothing new yet",
		picture: EmptyHook,
	},
};

/** What the picture means, and what they can do. */
function Caption({ kind, text, note, action, onAction }: Scene) {
	const [busy, setBusy] = useState(false);
	const { text: usual, below, wordless } = SCENES[kind];
	async function press() {
		setBusy(true);
		try {
			await onAction?.();
		} finally {
			setBusy(false);
		}
	}
	return (
		<motion.div
			role="status"
			className={cn(
				"flex flex-col",
				below ? "items-center gap-3 pt-2.5" : "min-w-0 items-start gap-2 pl-1",
			)}
			initial={{ opacity: 0, y: 4 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
		>
			<p
				className={cn(
					"text-balance text-[16px] text-foreground leading-6",
					wordless && "sr-only",
				)}
			>
				{text ?? usual}
			</p>
			{note && (
				<p className="max-w-80 text-pretty text-[14px] text-muted-foreground leading-5">
					{note}
				</p>
			)}
			{action && (
				<Button
					variant="secondary"
					size="compact"
					loading={busy}
					disabled={busy}
					onClick={press}
				>
					{action}
				</Button>
			)}
		</motion.div>
	);
}

function Prop({ kind }: { kind: Kind }) {
	const still = useReducedMotion();
	const { picture: Picture, below } = SCENES[kind];
	// The line draws itself.
	if (below) return <Picture />;
	return (
		<motion.div
			className="shrink-0"
			initial={still ? false : { opacity: 0, x: 10 }}
			animate={{ opacity: 1, x: 0 }}
			transition={spring.slow}
		>
			<Picture />
		</motion.div>
	);
}

/** Mochi's picture turned into a scene, or just the picture. Children stay mounted. */
export function MochiStage({
	scene,
	children,
}: {
	scene: Scene | null;
	children?: ReactNode;
}) {
	const look = scene && SCENES[scene.kind];
	return (
		<div className={cn(look?.below && "flex w-fit flex-col items-center")}>
			<div
				className={cn(
					"flex w-full gap-2.5 md:gap-3",
					look && !look.below ? "items-center" : "items-start",
				)}
			>
				<MochiPicture pose={look?.pose} />
				{scene && <Prop kind={scene.kind} />}
				{scene && !look?.below && <Caption key={scene.kind} {...scene} />}
				{children}
			</div>
			{scene && look?.below && <Caption key={scene.kind} {...scene} />}
		</div>
	);
}

/**
 * Something went wrong, told with Mochi's picture. In the chat this shows nothing by
 * itself: the row it is in does, in place of everything else there. Elsewhere it
 * brings its own Mochi.
 */
export function MochiScene({ kind, text, note, action, onAction }: Scene) {
	const report = useContext(RowContext);
	const latest = useRef(onAction);
	useEffect(() => {
		latest.current = onAction;
	});
	// Before the first paint, so the words don't flash.
	useLayoutEffect(
		() =>
			report?.({
				kind,
				text,
				note,
				action,
				onAction: () => latest.current?.(),
			}),
		[report, kind, text, note, action],
	);
	return report ? null : (
		<MochiStage scene={{ kind, text, note, action, onAction }} />
	);
}
