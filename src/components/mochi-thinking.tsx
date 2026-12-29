import { motion } from "motion/react";
import { spring } from "@/lib/springs";

// The cloud is round puffs around a solid middle, all one flat color, so they
// read as a single shape: [center x, center y, radius].
const PUFFS = [
	[13, 27, 11],
	[25, 15, 12],
	[42, 14, 13],
	[56, 25, 11],
	[47, 36, 10],
	[31, 38, 9],
	[19, 36, 9],
] as const;

// Seconds between one dot starting to lift and the next.
const STAGGER = 0.2;

/**
 * Mochi is working: a cloud where three dots lift and deepen in turn, in Mochi's
 * two greens. The small dot at its corner trails off towards Mochi, as the ones
 * on the person's bubble do towards their face. The motion lives in CSS (`styles.css`), so it
 * stays smooth while a reply streams in. With reduced motion the dots only
 * change color.
 */
export function MochiThinking() {
	return (
		<motion.div
			role="status"
			data-mochi-cloud
			// While Mochi changes costume beside it, the smoke turns into this cloud.
			className="relative h-12 w-[65px] origin-bottom-left [[data-changing]~*_&]:invisible"
			initial={{ opacity: 0, y: 8, scale: 0.96 }}
			animate={{ opacity: 1, y: 0, scale: 1 }}
			transition={spring.moderate}
		>
			<span className="sr-only">Mochi is thinking</span>
			<svg
				aria-hidden="true"
				viewBox="2.5 0 65 48"
				className="absolute inset-0 size-full overflow-visible fill-[#d5f2e5]"
			>
				<circle cx="5" cy="45" r="4.5" />
				<rect x="12" y="14" width="44" height="26" rx="12" />
				{PUFFS.map(([x, y, r], index) => (
					<circle
						key={`${x}-${y}`}
						cx={x + 0.5}
						cy={y}
						r={r}
						className="origin-center animate-mochi-puff [transform-box:fill-box] motion-reduce:animate-none"
						// Negative, so the puffs are already out of step at the start.
						style={{ animationDelay: `${index * -0.7}s` }}
					/>
				))}
			</svg>
			<span
				aria-hidden="true"
				className="absolute inset-0 flex items-center justify-center gap-[5px] pt-1"
			>
				{[0, 1, 2].map((dot) => (
					<span
						key={dot}
						className="size-2 animate-mochi-dot overflow-hidden rounded-full bg-[#93d3b9] motion-reduce:animate-none"
						style={{ animationDelay: `${dot * STAGGER}s` }}
					>
						<span
							className="block size-full animate-mochi-dot-color bg-[#1f9d74] opacity-0"
							style={{ animationDelay: `${dot * STAGGER}s` }}
						/>
					</span>
				))}
			</span>
		</motion.div>
	);
}
