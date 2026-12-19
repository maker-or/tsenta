import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

interface GoldCoinProps {
	flipCount?: number;
	isHovered?: boolean;
	className?: string;
}

const LAMBDA_MARK_PATH =
	"M0 -6.4 L6.0 5.6 L2.7 5.6 L0 0.25 L-2.7 5.6 L-6.0 5.6 Z";

export function GoldCoin({
	flipCount = 0,
	isHovered = false,
	className,
}: GoldCoinProps) {
	const prefersReducedMotion = useReducedMotion();
	const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
	const sideId = `coin-side-${rawId}`;
	const faceId = `coin-face-${rawId}`;
	const wellId = `coin-well-${rawId}`;
	const grooveId = `coin-groove-${rawId}`;

	return (
		<div className="shrink-0" style={{ perspective: 220 }}>
			<motion.svg
				viewBox="0 0 32 32"
				aria-hidden="true"
				className={cn("size-8 shrink-0 will-change-transform", className)}
				animate={{
					rotateY: prefersReducedMotion ? 0 : flipCount * 360,
					scale: !prefersReducedMotion && isHovered ? 1.06 : 1,
				}}
				transition={{
					rotateY: spring.slow,
					scale: isHovered ? spring.fast : spring.fast.exit,
				}}
			>
				<defs>
					<linearGradient id={sideId} x1="0%" y1="0%" x2="0%" y2="100%">
						<stop offset="0%" stopColor="#F5B427" />
						<stop offset="28%" stopColor="#FFE175" />
						<stop offset="62%" stopColor="#E08B13" />
						<stop offset="100%" stopColor="#B86206" />
					</linearGradient>
					<linearGradient id={faceId} x1="12%" y1="8%" x2="88%" y2="92%">
						<stop offset="0%" stopColor="#FFF8B8" />
						<stop offset="45%" stopColor="#FFE154" />
						<stop offset="100%" stopColor="#F4B41B" />
					</linearGradient>
					<radialGradient id={wellId} cx="44%" cy="38%" r="65%">
						<stop offset="0%" stopColor="#FFF394" />
						<stop offset="58%" stopColor="#FFDC4F" />
						<stop offset="100%" stopColor="#F3B822" />
					</radialGradient>
					<linearGradient id={grooveId} x1="15%" y1="0%" x2="85%" y2="100%">
						<stop offset="0%" stopColor="#B85C05" />
						<stop offset="55%" stopColor="#CE720A" />
						<stop offset="100%" stopColor="#E48D15" />
					</linearGradient>
				</defs>

				<g transform="translate(14.6 16) rotate(-10)">
					{/* 3D golden coin thickness edge (no dark outer ring) */}
					<ellipse
						cx="2.5"
						cy="0"
						rx="12.2"
						ry="12.8"
						fill={`url(#${sideId})`}
					/>
					<rect
						x="0"
						y="-12.8"
						width="2.5"
						height="25.6"
						fill={`url(#${sideId})`}
					/>

					{/* Luminous gold front face */}
					<ellipse
						cx="0"
						cy="0"
						rx="12.2"
						ry="12.8"
						fill={`url(#${faceId})`}
						stroke="#DD8B12"
						strokeOpacity="0.45"
						strokeWidth="0.6"
					/>

					{/* Spacious recessed inner dish */}
					<ellipse cx="0" cy="0" rx="9.5" ry="10.0" fill={`url(#${wellId})`} />
					<path
						d="M-8.6 3.5A9.5 10.0 0 0 1 7.0 -6.4"
						fill="none"
						stroke="#D47A0C"
						strokeOpacity="0.72"
						strokeWidth="1.2"
						strokeLinecap="round"
					/>
					<path
						d="M8.4 -2.6A9.5 10.0 0 0 1 -6.0 7.5"
						fill="none"
						stroke="#FFFCE6"
						strokeOpacity="0.85"
						strokeWidth="0.95"
						strokeLinecap="round"
					/>

					{/* Debossed / engraved Λ mark: lower-right wall catchlight + top-left shadow + stamped fill */}
					<path
						d={LAMBDA_MARK_PATH}
						transform="translate(0.7 0.55)"
						fill="#FFF9C8"
						fillOpacity="0.9"
					/>
					<path
						d={LAMBDA_MARK_PATH}
						transform="translate(-0.45 -0.35)"
						fill="#994B02"
					/>
					<path d={LAMBDA_MARK_PATH} fill={`url(#${grooveId})`} />
				</g>
			</motion.svg>
		</div>
	);
}

interface CoinBadgeProps {
	count?: number;
	className?: string;
}

export function CoinBadge({ count = 25, className }: CoinBadgeProps) {
	const { size } = useSizeContext();
	const prefersReducedMotion = useReducedMotion();
	const [flipCount, setFlipCount] = useState(0);
	const [isHovered, setIsHovered] = useState(false);

	return (
		<motion.div
			onHoverStart={() => {
				setIsHovered(true);
				if (!prefersReducedMotion) {
					setFlipCount((prev) => prev + 1);
				}
			}}
			onHoverEnd={() => setIsHovered(false)}
			className={cn(
				"inline-flex h-11 shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-full border border-black/[0.06] bg-accent/80 pl-1.5 pr-3 transition-[color,background-color,border-color,transform] duration-100 ease-out hover:border-black/[0.1] hover:bg-accent active:scale-[0.97] dark:border-white/[0.08] dark:hover:border-white/[0.14]",
				className,
			)}
		>
			<GoldCoin flipCount={flipCount} isHovered={isHovered} />

			<span
				className={cn(
					typeClass("title", size),
					"leading-none tabular-nums text-foreground/75",
				)}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				{count}
				<span className="sr-only"> credits</span>
			</span>
		</motion.div>
	);
}
