import { motion } from "motion/react";
import type { ReactNode } from "react";
import {
	MOCHI_NOSE,
	MochiBody,
	MochiPirateHat,
	MochiShades,
} from "@/components/mochi-picture";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

// The animations start part way in, so no two Mochis move in step.

// Mochi's two greens.
const LINE = "#1f9d74";
const FILL = "#d5f2e5";
// Between the two, for what Mochi wears.
const WORN = "#93d3b9";
// The only other color, and only on what each one is after.
const GOLD_LINE = "#9a6206";
const GOLD = "#ffd45e";

const SWING = "animate-mochi-swing motion-reduce:animate-none";
const TOSS =
	"animate-mochi-toss [transform-box:fill-box] origin-center motion-reduce:animate-none";

/** Out from the body's right side. The hand goes on top of what it holds. */
function Arm({ children }: { children: ReactNode }) {
	return (
		<g transform="translate(120 -16)">
			<path strokeWidth="25" d="M-10 101C2 103 12 100 19 92" />
			<path stroke={FILL} strokeWidth="12" d="M-18 100C-2 103 12 100 19 92" />
			{children}
			<path
				fill={FILL}
				strokeWidth="6"
				d="M13 82c5-5 14-4 18 1 4 6 1 13-5 15-7 2-14 0-16-5-1-4 0-8 3-11Z"
			/>
		</g>
	);
}

/**
 * One Mochi in color, peeking up from below the screen: the picture ends well above
 * the end of the body. `from` and `to` are its sides.
 */
function Mochi({
	from,
	to,
	pirate = false,
	children,
}: {
	from: number;
	to: number;
	pirate?: boolean;
	children: ReactNode;
}) {
	return (
		<svg
			aria-hidden="true"
			viewBox={`${from} -44 ${to - from} 150`}
			fill="none"
			stroke={LINE}
			strokeLinecap="round"
			strokeLinejoin="round"
			className="block h-[76px] w-auto overflow-visible md:h-[98px] lg:h-[116px] xl:h-[136px]"
		>
			<g fill={FILL}>
				<MochiBody />
			</g>
			<path fill={LINE} stroke="none" d={MOCHI_NOSE} />
			{pirate ? (
				<g className="text-[#1f9d74]">
					<circle cx="84" cy="48" r="4.5" fill={LINE} stroke="none" />
					<MochiPirateHat />
				</g>
			) : (
				<g className="text-[#1f9d74]">
					<MochiShades />
				</g>
			)}
			{children}
		</svg>
	);
}

function Angler() {
	return (
		<Mochi from={12} to={250}>
			<g fill={WORN} strokeWidth="6">
				<path d="M42 20C42 4 49-6 65-6S89 4 89 19Z" />
				<path d="M22 31C33 25 39 19 42 11 57 15 74 15 89 10 92 18 98 24 109 28 82 37 48 38 22 31Z" />
			</g>
			<Arm>
				<path strokeWidth="7" d="M12 108C34 74 62 38 98 20" />
				<g className={cn("origin-[98px_20px]", SWING)}>
					<path strokeWidth="3" d="M98 20v38" />
					<g fill={GOLD} stroke={GOLD_LINE} strokeWidth="5">
						<path d="M98 92 88 106c7 3 13 3 20 0Z" />
						<path d="M98 57c12 9 13 26 0 38-13-12-12-29 0-38Z" />
						<path d="M99 70h.1" />
					</g>
				</g>
			</Arm>
		</Mochi>
	);
}

function Detective() {
	return (
		<Mochi from={12} to={208}>
			<g fill={WORN} strokeWidth="6">
				<path d="M37 26C36 4 49-8 65-8S94 3 94 25C76 19 54 19 37 26Z" />
				<path d="M25 33C48 18 84 17 107 30 100 37 91 36 84 32 68 27 55 28 45 34 38 38 29 38 25 33Z" />
				<path strokeWidth="4" d="M65-8v28" />
				<path d="M65-9C56-21 48-15 52-9s9 3 13 0c4 3 9 6 13 0S74-21 65-9Z" />
			</g>
			<Arm>
				<g
					className={cn("origin-[20px_90px]", SWING)}
					style={{ animationDelay: "-0.9s" }}
				>
					<path strokeWidth="9" d="M14 104 38 66" />
					<circle cx="54" cy="42" r="27" fill="#fff" strokeWidth="7" />
					{/* What it found: a job. */}
					<g fill={GOLD} stroke={GOLD_LINE} strokeWidth="4">
						<path fill="none" d="M48 35c0-7 12-7 12 0" />
						<path d="M40 36c9-1 19-1 28 0v17c-9 1-19 1-28 0Z" />
						<path d="M40 44h28" />
					</g>
				</g>
			</Arm>
		</Mochi>
	);
}

/** Off to an interview. */
function Candidate() {
	return (
		<Mochi from={-30} to={182}>
			<g fill={WORN} strokeWidth="5">
				<path d="m60 97-7 23 11 10 11-10-7-23Z" />
				<path d="M56 86c5-1 11-1 16 0l-4 11h-8Z" />
			</g>
			{/* The other arm, waving. */}
			<g transform="translate(8 -16) scale(-1 1)">
				<g className="origin-[-10px_98px] animate-mochi-wave motion-reduce:animate-none">
					<path strokeWidth="25" d="M-10 98C6 98 16 84 19 62" />
					<path stroke={FILL} strokeWidth="12" d="M-18 98C6 98 16 84 19 62" />
				</g>
			</g>
			<Arm>
				<g fill={GOLD} stroke={GOLD_LINE} strokeWidth="6">
					<path fill="none" d="M12 102c-1-17 21-17 20 0" />
					<path d="M-5 102c18-2 36-2 54 0 2 10 2 20 0 30-18 2-36 2-54 0-2-10-2-20 0-30Z" />
					<path d="M-5 115h54M22 112v7" />
				</g>
			</Arm>
		</Mochi>
	);
}

function Pirate() {
	return (
		<Mochi pirate from={12} to={250}>
			<g
				transform="translate(133 28) scale(.8)"
				fill={GOLD}
				stroke={GOLD_LINE}
				strokeWidth="7"
			>
				<path d="M20 74c-3-20-1-37 11-41 20-3 44-3 64 0 12 4 14 21 11 41Z" />
				<path
					fill="#c98a1b"
					d="M31 74c-2-14-1-24 5-27 17-2 37-2 54 0 6 3 7 13 5 27Z"
				/>
				<g className={TOSS}>
					<circle cx="63" cy="66" r="12" />
					<path strokeWidth="5" d="M63 62v8" />
				</g>
				<path fill="#5a3904" d="M14 74c32-2 66-2 98 0l-6 16H20Z" />
				<circle cx="35" cy="80" r="11" />
				<circle cx="92" cy="80" r="11" />
				<circle cx="54" cy="77" r="12" />
				<circle cx="74" cy="78" r="12" />
				<path d="M17 89c30-2 62-2 92 0 2 15 1 29-2 43-29 2-59 2-88 0-3-14-4-28-2-43Z" />
				<path fill="none" d="M36 90v42M90 90v42" />
				<path fill="#fff3c9" d="M54 87h18v15c0 5-4 8-9 8s-9-3-9-8Z" />
			</g>
		</Mochi>
	);
}

function Cook() {
	return (
		<Mochi from={12} to={232}>
			<path
				fill="#fff"
				strokeWidth="6"
				d="M44 7C29 6 26-14 41-18 44-33 62-37 70-26 82-35 100-24 95-11 106-4 100 8 89 7L90 24C75 19 58 19 43 25Z"
			/>
			<path strokeWidth="5" d="M45 10c14-4 29-4 43-1" />
			<Arm>
				<g
					className={TOSS}
					style={{ animationDelay: "-1.3s" }}
					stroke={GOLD_LINE}
					strokeWidth="6"
				>
					<ellipse cx="76" cy="75" rx="22" ry="7" fill={GOLD} />
				</g>
				<g fill={WORN}>
					<path strokeWidth="9" d="M20 92 48 87" />
					<path
						strokeWidth="6"
						d="M46 81c20 2 40 2 60 0 0 14-8 21-20 21H66c-12 0-20-7-20-21Z"
					/>
				</g>
			</Arm>
		</Mochi>
	);
}

function Astronaut() {
	return (
		<Mochi from={4} to={202}>
			<g>
				<circle
					cx="64"
					cy="44"
					r="57"
					fill={WORN}
					fillOpacity=".3"
					strokeWidth="6"
				/>
				<path stroke="#fff" strokeWidth="6" d="M88 4c9 5 16 12 20 21" />
			</g>
			<Arm>
				<path strokeWidth="7" d="M22 160V-10" />
				<g
					className={cn("origin-[24px_10px]", SWING)}
					style={{ animationDelay: "-1.7s" }}
					fill={GOLD}
					stroke={GOLD_LINE}
					strokeWidth="6"
				>
					<path d="M24-8c16-7 28 7 48 0v38c-20 7-32-7-48 0Z" />
					<path fill="none" d="m38 19 10-15 10 15" />
				</g>
			</Arm>
		</Mochi>
	);
}

// Left to right. The narrower the screen, the fewer come.
const CAST = [
	{ name: "angler", Who: Angler, from: "hidden md:block" },
	{ name: "detective", Who: Detective },
	{ name: "candidate", Who: Candidate },
	{ name: "pirate", Who: Pirate },
	{ name: "cook", Who: Cook, from: "hidden md:block" },
	{ name: "astronaut", Who: Astronaut, from: "hidden lg:block" },
];

/**
 * Mochi in its different jobs, along the bottom of the sign-in page. On a phone they
 * fade out: Safari shows the page below them, behind its bar, so a hard edge looks cut.
 */
export function SignInMochis() {
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none flex w-full select-none items-end justify-evenly overflow-hidden max-md:mask-b-from-60%"
		>
			{CAST.map(({ name, Who, from }, index) => (
				<motion.div
					key={name}
					className={cn("shrink-0", from)}
					initial={{ y: "100%" }}
					animate={{ y: 0 }}
					transition={{ ...spring.slow, delay: 0.1 + index * 0.05 }}
				>
					<Who />
				</motion.div>
			))}
		</div>
	);
}
