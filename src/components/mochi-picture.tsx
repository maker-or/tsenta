import {
	animate,
	easeInOut,
	type MotionValue,
	motion,
	transform,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	createContext,
	type Ref,
	useContext,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import {
	CLEARS_AT,
	type CloudSpot,
	HIDDEN_AT,
	SMOKE_BOMB_LASTS,
	SmokeBomb,
} from "@/components/smoke-bomb";
import type { MochiAgent } from "@/lib/mochi-agents";
import { cn } from "@/lib/utils";

/** Which Mochi someone is talking to, so every picture in a chat wears the same. */
export const MochiAgentContext = createContext<MochiAgent>("general");

export type MochiPose =
	| "usual"
	/** Without its color, when it is cut off. */
	| "gray"
	/** Gray too, with its sunglasses off. */
	| "looking"
	/** Gray, with a pirate's hat and eye patch. */
	| "pirate";

export const MOCHI_NOSE = "M64 55c6-1 9 2 9 6 0 5-4 8-9 8s-9-4-9-8 3-6 9-6Z";

/** The outlines. Whoever draws them picks the two shades. */
export function MochiBody() {
	return (
		<>
			<path
				strokeWidth="7"
				d="M44 26c-3-7-10-10-16-7-8 3-10 13-5 19 2 3 4 4 7 6M90 24c3-7 10-11 16-8 8 4 9 14 5 20-2 4-6 6-10 7"
			/>
			<path
				strokeWidth="7"
				d="M30 44c3-8 7-14 14-18 5-6 14-9 23-9 10 0 18 2 24 7 6 4 9 11 10 19 1 25 6 49 10 73 1 10-3 15-13 16-23 3-47 3-70 0-10-1-14-7-12-16 6-24 11-48 13-73Z"
			/>
			<path
				strokeWidth="6"
				d="M49 52c-6 6-7 15-3 21 4 7 11 9 19 9s15-3 18-10c3-6 2-14-3-19"
			/>
			<path strokeWidth="5" d="M58 76l6-6 6 6M64 70v-4" />
		</>
	);
}

export function MochiShades() {
	return (
		<>
			<path strokeWidth="5" d="M27 46c25-1 50-2 77-3" />
			<path
				strokeWidth="3"
				fill="currentColor"
				d="m34 40 24-1-4 14-16 1ZM71 39l24-1-4 14-16 1Z"
			/>
		</>
	);
}

/** With the eye patch. */
export function MochiPirateHat() {
	return (
		<>
			<path strokeWidth="4" d="M31 63 45 49 78 30" />
			<path
				strokeWidth="4"
				fill="currentColor"
				d="M36 44c6-2 13-2 18 0 1 8-3 14-9 14s-10-6-9-14Z"
			/>
			<path
				strokeWidth="6"
				fill="currentColor"
				d="M27 31C37 25 39 6 50 1c10-5 24-5 34 0 11 5 13 23 23 29-26-8-54-8-80 1Z"
			/>
			<g className="stroke-[#f4f5f4] dark:stroke-[#212b27]">
				<path strokeWidth="4" d="m57 7 20 12M77 7 57 19" />
			</g>
		</>
	);
}

/** For interviews: a collar and tie, and a briefcase. */
function InterviewCostume() {
	return (
		<g strokeWidth="5">
			<path
				fill="currentColor"
				strokeWidth="4"
				d="M59 93h10l5 26-10 11-9-11Z"
			/>
			<path className="fill-white" d="M46 84 64 92 53 105 43 97Z" />
			<path className="fill-white" d="M82 84 64 92 75 105 85 97Z" />
			<path fill="none" d="M88 107c-1-12 15-12 14 0" />
			<path d="M75 107c13-2 27-2 40 0 2 9 2 18 0 27-13 2-27 2-40 0-2-9-2-18 0-27Z" />
			<path strokeWidth="4" d="M75 119h40M95 116v7" />
		</g>
	);
}

/** For connections: a mail carrier's cap and bag, with the note in it. */
function ConnectionsCostume() {
	return (
		<>
			<g strokeWidth="5">
				<path d="M34 24C27 11 34 1 47-1 60-4 75-4 87-1 100 2 105 11 99 24 78 17 56 17 34 24Z" />
				<path
					fill="currentColor"
					d="M33 25C54 16 79 16 100 24 104 28 103 32 98 32 77 27 56 27 36 33 30 33 29 29 33 25Z"
				/>
				<path className="fill-white" d="M56-1h21v14H56Z" />
				<path fill="none" strokeWidth="4" d="m57 1 9 7 10-7" />
			</g>
			<path fill="none" strokeWidth="7" d="M28 84C48 90 66 98 80 108" />
			<g strokeWidth="5">
				<path className="fill-white" d="M75 95 103 90 107 112 79 116Z" />
				<path d="M69 106C84 103 98 103 113 105L112 132C98 135 84 135 71 133Z" />
				<path fill="none" d="M69 106C82 120 100 120 113 105" />
			</g>
		</>
	);
}

/** Set just before Mochi changes, so the cloud beside it doesn't show up first. */
export const AboutToChangeContext = createContext(false);

const parts = (...all: number[]) => all.map((part) => part * SMOKE_BOMB_LASTS);
const TRICK_AT = parts(0, 0.13, 0.26, 0.36, 0.45, 0.7, 0.85, 1);
const SMOOTH = { ease: easeInOut };
/** Comes closer for its trick, and goes back while the smoke clears. */
const closer = transform(parts(0, 0.16, 0.6, 0.92), [1, 1.45, 1.45, 1], SMOOTH);

const cloudOf = (picture: SVGSVGElement | null) =>
	picture?.parentElement?.querySelector("[data-mochi-cloud]");

/** Where the cloud in the same row is, measured from Mochi's picture. */
function findCloud(picture: SVGSVGElement | null, now: number) {
	const cloud = cloudOf(picture)?.getBoundingClientRect();
	if (!picture || !cloud) return null;
	const mochi = picture.getBoundingClientRect();
	// It grows from its bottom left corner.
	const unit = mochi.width / closer(now) / 108;
	const top = mochi.bottom - 130 * unit;
	return {
		x: 12 + (cloud.left - mochi.left) / unit,
		y: 10 + (cloud.top - top) / unit,
		scale: cloud.width / 65 / unit,
	};
}

/**
 * What Mochi wears. When another one takes over while it is on screen, it changes
 * behind the smoke of a bomb.
 */
function useCostume() {
	const agent = useContext(MochiAgentContext);
	const picture = useRef<SVGSVGElement>(null);
	const [worn, setWorn] = useState(agent);
	const [changing, setChanging] = useState(false);
	const [smokeTo, setSmokeTo] = useState<CloudSpot | null>(null);
	/** The cloud it was on its way to is gone: Mochi has begun to speak. */
	const [cutShort, setCutShort] = useState(false);
	/** How far into the trick it is, in seconds. */
	const time = useMotionValue(0);
	const still = useReducedMotion();
	const latest = useRef(agent);
	// Before the first paint, so the cloud beside it doesn't flash.
	useLayoutEffect(() => {
		if (latest.current === agent) return;
		latest.current = agent;
		if (still) {
			setWorn(agent);
			return;
		}
		setChanging(true);
		setSmokeTo(null);
		setCutShort(false);
		time.jump(0);
		let clearing = false;
		let spot: CloudSpot | null = null;
		const trick = animate(time, SMOKE_BOMB_LASTS, {
			duration: SMOKE_BOMB_LASTS,
			ease: "linear",
			onUpdate: (now) => {
				if (now >= HIDDEN_AT) setWorn(agent);
				if (now < CLEARS_AT) return;
				if (!clearing) {
					clearing = true;
					spot = findCloud(picture.current, now);
					setSmokeTo(spot);
				} else if (spot && !cloudOf(picture.current)) setCutShort(true);
			},
			onComplete: () => setChanging(false),
		});
		return () => trick.stop();
	}, [agent, still, time]);
	return { picture, worn, changing, time, smokeTo, cutShort };
}

/**
 * Mochi, in the same two-tone drawing style as the person's face. As wide as the
 * face but taller, to fit the long body.
 */
export function MochiPicture(look: { pose?: MochiPose; className?: string }) {
	return <MochiDrawing {...useCostume()} {...look} />;
}

/** The picture itself, in one costume, at one moment of its trick. */
export function MochiDrawing({
	picture,
	worn,
	changing,
	time,
	smokeTo,
	cutShort = false,
	pose = "usual",
	className,
}: {
	picture?: Ref<SVGSVGElement>;
	worn: MochiAgent;
	/** Whether the bomb and the smoke are there. */
	changing: boolean;
	/** Seconds into the trick. */
	time: MotionValue<number>;
	/** The cloud the smoke turns into, or null when there is none. */
	smokeTo: CloudSpot | null;
	/** Lets go of the smoke early. */
	cutShort?: boolean;
	pose?: MochiPose;
	className?: string;
}) {
	const aboutToChange = useContext(AboutToChangeContext);
	const scale = useTransform(time, closer);
	// Leans back with the bomb, throws it, and stands proud in the new costume.
	const rotate = useTransform(
		time,
		TRICK_AT,
		[0, -8, -10, 9, 0, 0, 0, 0],
		SMOOTH,
	);
	const scaleY = useTransform(
		time,
		TRICK_AT,
		[1, 1.04, 1.06, 0.9, 1, 0.94, 1.06, 1],
		SMOOTH,
	);
	const gray = pose !== "usual";
	const pirate = pose === "pirate";
	const bare = pose === "looking" || pirate;
	return (
		<motion.svg
			ref={picture}
			data-changing={changing || aboutToChange || undefined}
			style={{ scale, originX: 0, originY: 1 }}
			aria-hidden="true"
			viewBox="12 10 108 130"
			fill="none"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={cn(
				"aspect-[108/130] w-11 shrink-0 overflow-visible transition-colors duration-200 md:w-13",
				gray ? "text-[#212b27] dark:text-[#8b9490]" : "text-[#1f9d74]",
				// Over the cloud beside it.
				changing && "relative z-10",
				className,
			)}
		>
			<motion.g
				style={{
					rotate,
					scaleY,
					transformBox: "view-box",
					originX: 0.5,
					originY: 1,
				}}
			>
				<g
					stroke="currentColor"
					className={cn(
						"transition-[fill] duration-200",
						gray ? "fill-[#c4c4c4] dark:fill-[#d5d9d7]" : "fill-[#d5f2e5]",
					)}
				>
					<MochiBody />
				</g>
				<g fill="currentColor">
					<path d={MOCHI_NOSE} />
					<g
						className={cn(
							"transition-opacity duration-200",
							!bare && "opacity-0",
						)}
					>
						<circle cx="45" cy="49" r="4.5" />
						<circle cx="84" cy="48" r="4.5" />
					</g>
				</g>
				<g
					stroke="currentColor"
					className={cn("transition-opacity duration-200", bare && "opacity-0")}
				>
					<MochiShades />
				</g>
				<g
					stroke="currentColor"
					className={cn(
						"transition-opacity duration-200",
						!pirate && "opacity-0",
					)}
				>
					<MochiPirateHat />
				</g>
				{worn !== "general" && (
					<g
						stroke="currentColor"
						className={cn(
							"transition-[opacity,fill] duration-200",
							gray ? "fill-[#a3a8a6]" : "fill-[#93d3b9]",
							pirate && "opacity-0",
						)}
					>
						{worn === "interviews" ? (
							<InterviewCostume />
						) : (
							<ConnectionsCostume />
						)}
					</g>
				)}
			</motion.g>
			{changing && (
				<g
					className={cn(
						"transition-opacity duration-150",
						cutShort && "opacity-0",
					)}
				>
					<SmokeBomb time={time} to={smokeTo} />
				</g>
			)}
		</motion.svg>
	);
}
