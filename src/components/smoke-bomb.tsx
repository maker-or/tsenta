import {
	easeIn,
	easeInOut,
	easeOut,
	type MotionValue,
	motion,
	transform,
	useTransform,
} from "motion/react";

/** When the smoke hides Mochi, when it starts to clear, and when it is over. In seconds. */
export const HIDDEN_AT = 1.02;
export const CLEARS_AT = 1.15;
export const SMOKE_BOMB_LASTS = 1.95;

const BANG_AT = 0.72;
/** Where the bomb lands, by Mochi's feet. */
const FEET = { x: 98, y: 132 };

/** Everything here follows one clock, so it can be played, stopped and stepped through. */
type Clock = MotionValue<number>;

/** Where the cloud of a thinking Mochi is, in the space of Mochi's picture. */
export type CloudSpot = { x: number; y: number; scale: number };
/** As in the chat on a phone. */
export const BESIDE_MOCHI: CloudSpot = { x: 144.5, y: 34.5, scale: 2.455 };

/**
 * Middle and size of each puff, twice. First as smoke: together they hide Mochi, cap and
 * bag too. Then as the cloud in `mochi-thinking.tsx`, which they turn into.
 */
const PUFFS = [
	[64, 116, 36, 31.5, 38, 9],
	[22, 116, 30, 19.5, 36, 9],
	[108, 114, 33, 47.5, 36, 10],
	[20, 74, 31, 13.5, 27, 11],
	[112, 72, 32, 56.5, 25, 11],
	[64, 66, 42, 34, 27, 13],
	[36, 34, 30, 25.5, 15, 12],
	[96, 28, 31, 42.5, 14, 13],
	[66, 14, 27, 34, 21, 12],
	[-8, 98, 17, 5, 45, 4.5],
	[140, 96, 17, 43, 27, 13],
	[132, 44, 14, 46, 24, 12],
	[2, 46, 13, 25, 27, 13],
] as const;
/** Left edge of that cloud's drawing. */
const CLOUD_LEFT = 2.5;
/** Middle of each of its dots. */
const DOTS = [22, 35, 48];
/** With no cloud to turn into, it all goes up here. */
const AWAY = { x: 132, y: -14 };

/** The curl that makes a round shape look like smoke. Only on a few. */
const CURLED = new Set([1, 4, 5, 7]);
const curl = (x: number, y: number, r: number) =>
	`M${x - r * 0.45} ${y + r * 0.1}a${r * 0.42} ${r * 0.42} 0 1 1 ${r * 0.5} ${r * 0.38}`;

const mix = (from: number, to: number, part: number) =>
	from + (to - from) * part;
const bursts = transform(
	[BANG_AT, BANG_AT + 0.22, BANG_AT + 0.34],
	[0, 1.1, 1],
	{ ease: [easeOut, easeInOut] },
);
const clears = transform([CLEARS_AT, SMOKE_BOMB_LASTS - 0.12], [0, 1], {
	ease: easeInOut,
});

/**
 * One puff at one moment. All of them move together from one shape to the other, so it
 * stays one cloud and never falls apart into bubbles.
 */
function puffAt(index: number, now: number, to: CloudSpot | null) {
	const [smokeX, smokeY, smokeR, cloudX, cloudY, cloudR] = PUFFS[index];
	const out = bursts(now);
	const part = clears(now);
	const end = to
		? {
				x: to.x + (cloudX - CLOUD_LEFT) * to.scale,
				y: to.y + cloudY * to.scale,
				r: cloudR * to.scale,
			}
		: { ...AWAY, r: 0 };
	return {
		x: mix(mix(FEET.x, smokeX, Math.min(out, 1)), end.x, part),
		y: mix(mix(FEET.y, smokeY, Math.min(out, 1)), end.y, part),
		r: mix(smokeR * out, end.r, part),
	};
}

type Layer = "outline" | "inside" | "curl";
type SmokeProps = {
	time: Clock;
	/** The cloud it turns into, or null when there is none. */
	to: CloudSpot | null;
};

function Puff({
	index,
	layer,
	time,
	to,
}: SmokeProps & { index: number; layer: Layer }) {
	const cx = useTransform(time, (now) => puffAt(index, now, to).x);
	const cy = useTransform(time, (now) => puffAt(index, now, to).y);
	const r = useTransform(time, (now) => puffAt(index, now, to).r);
	const d = useTransform(() => curl(cx.get(), cy.get(), r.get()));
	return layer === "curl" ? (
		<motion.path d={d} />
	) : (
		<motion.circle cx={cx} cy={cy} r={r} />
	);
}

/** One layer of every puff. */
function Puffs({ layer, ...smoke }: SmokeProps & { layer: Layer }) {
	return PUFFS.map(
		([x, y], index) =>
			(layer !== "curl" || CURLED.has(index)) && (
				<Puff key={`${x},${y}`} index={index} layer={layer} {...smoke} />
			),
	);
}

/** The three dots of a thinking Mochi, once the cloud is there. */
function Dots({ time, to }: { time: Clock; to: CloudSpot }) {
	const r = useTransform(
		time,
		[SMOKE_BOMB_LASTS - 0.2, SMOKE_BOMB_LASTS],
		[0, 4 * to.scale],
		{ ease: easeOut },
	);
	return DOTS.map((x) => (
		<motion.circle
			key={x}
			className="fill-[#93d3b9]"
			cx={to.x + (x - CLOUD_LEFT) * to.scale}
			cy={to.y + 26 * to.scale}
			r={r}
		/>
	));
}

/**
 * All the outlines, then the insides over them, then the curls, so it is one cloud. On
 * its way it loses its lines and takes the color of the other.
 */
function Smoke({ time, to }: SmokeProps) {
	// Lines have a width even where a puff has no size yet, and would show as a dot.
	const there = useTransform(time, (now) => (now > BANG_AT ? 1 : 0));
	const strokeWidth = useTransform(
		time,
		(now) => 12 * Math.min(1, bursts(now)) * (1 - clears(now)),
	);
	const lines = useTransform(time, (now) => (clears(now) > 0.98 ? 0 : 1));
	const curlWidth = useTransform(time, (now) => 5 * Math.min(1, bursts(now)));
	const curls = useTransform(time, (now) => 1 - Math.min(1, clears(now) * 2.5));
	const fill = useTransform(
		time,
		[CLEARS_AT, SMOKE_BOMB_LASTS - 0.12],
		["#ffffff", to ? "#d5f2e5" : "#ffffff"],
	);
	return (
		<motion.g style={{ opacity: there }}>
			<motion.g
				fill="currentColor"
				stroke="currentColor"
				style={{ strokeWidth, opacity: lines }}
			>
				<Puffs layer="outline" time={time} to={to} />
			</motion.g>
			<motion.g style={{ fill }}>
				<Puffs layer="inside" time={time} to={to} />
			</motion.g>
			<motion.g
				fill="none"
				stroke="currentColor"
				style={{ opacity: curls, strokeWidth: curlWidth }}
			>
				<Puffs layer="curl" time={time} to={to} />
			</motion.g>
			{to && <Dots time={time} to={to} />}
		</motion.g>
	);
}

const THROW_TIMES = [0, 0.34, 0.6, 0.72, 1].map((part) => part * BANG_AT);
const THROW_EASE = { ease: [easeOut, easeInOut, easeOut, easeIn] };

function Bomb({ time }: { time: Clock }) {
	const x = useTransform(
		time,
		THROW_TIMES,
		[92, 122, 122, 126, FEET.x],
		THROW_EASE,
	);
	const y = useTransform(
		time,
		THROW_TIMES,
		[96, 44, 48, 26, FEET.y - 12],
		THROW_EASE,
	);
	const rotate = useTransform(
		time,
		THROW_TIMES,
		[-40, 8, 0, -20, 350],
		THROW_EASE,
	);
	// Gone as soon as the smoke is over it.
	const scale = useTransform(
		time,
		[0, 0.24, 0.43, BANG_AT + 0.02, BANG_AT + 0.07],
		[0, 1.1, 1, 1, 0],
		THROW_EASE,
	);
	// Burnt down just before it lands.
	const spark = useTransform(
		time,
		(now) =>
			(0.9 + 0.3 * Math.sin(now * 35)) *
			Math.min(1, Math.max(0, (BANG_AT - 0.06 - now) / 0.06)),
	);
	const fuse = useTransform(time, [BANG_AT - 0.1, BANG_AT - 0.02], [1, 0]);
	return (
		<motion.g style={{ x, y, rotate, scale }}>
			<circle r="17" fill="currentColor" />
			<motion.path
				stroke="currentColor"
				strokeWidth="5"
				fill="none"
				d="M9-14c2-9 8-11 13-8"
				style={{ scale: fuse, originX: 0, originY: 1 }}
			/>
			<path
				className="stroke-[#d5f2e5]"
				strokeWidth="4"
				fill="none"
				d="M-9-3c1-4 3-6 6-7"
			/>
			{/* The fuse is lit. */}
			<motion.path
				stroke="currentColor"
				strokeWidth="4"
				d="M27-28l4-5M29-20h7M21-30v-7"
				style={{ scale: spark }}
			/>
		</motion.g>
	);
}

/**
 * A ninja's way out: Mochi pulls out a bomb, throws it at its own feet and is gone in
 * the smoke, which then slides off and becomes the cloud of a thinking Mochi. Drawn over
 * the picture, in the same two shades and the same space.
 */
export function SmokeBomb({ time, to }: SmokeProps) {
	return (
		<>
			<Bomb time={time} />
			<Smoke time={time} to={to} />
		</>
	);
}
