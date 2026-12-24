import { useId } from "react";
import { MOCHI_NOSE, MochiBody, MochiShades } from "@/components/mochi-picture";

// Mochi's signature palette (matches sign-in-mochis.tsx and mochi-picture.tsx).
const LINE = "#1f9d74";
const FILL = "#d5f2e5";
const WORN = "#93d3b9";
const GOLD = "#ffd45e";
const GOLD_LINE = "#9a6206";

/**
 * Mochi peeking cheerfully out of an empty applications folder, waiting for the
 * first role you submit or track. Reuses Mochi's exact head/shades geometry.
 */
export function EmptyApplicationsMochi({ className }: { className?: string }) {
	const clipId = useId();
	return (
		<svg
			viewBox="0 0 220 156"
			fill="none"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			className={className}
		>
			<defs>
				<clipPath id={clipId}>
					<rect x="0" y="0" width="220" height="110" />
				</clipPath>
			</defs>

			{/* Soft ground shadow */}
			<ellipse cx="110" cy="146" rx="74" ry="6.5" fill={WORN} opacity="0.32" />

			{/* Subtle dashed trail toward the waiting paper plane */}
			<path
				d="M168 62C173 50 179 42 186 36"
				stroke={LINE}
				strokeOpacity="0.35"
				strokeWidth="2.5"
				strokeDasharray="1 7"
			/>

			{/* Open folder back flap */}
			<path
				d="M44 64C44 57 49 52 56 52H88C94 52 98 55 101 60L104 65H164C171 65 176 70 176 77V131C176 136 172 140 167 140H53C48 140 44 136 44 131Z"
				fill={WORN}
				stroke={LINE}
				strokeWidth="5.5"
			/>

			{/* Mochi peeking up from inside the folder (clipped safely inside the pocket) */}
			<g clipPath={`url(#${clipId})`}>
				<g transform="translate(46 10)">
					{/* Waving right arm */}
					<g transform="translate(103 -14)">
						<g className="origin-[-4px_92px] animate-mochi-wave motion-reduce:animate-none">
							<path
								stroke={LINE}
								strokeWidth="20"
								d="M-8 94C6 94 15 80 18 60"
							/>
							<path
								stroke={FILL}
								strokeWidth="9"
								d="M-12 94C6 94 15 80 18 60"
							/>
						</g>
					</g>

					{/* Body, face, ears, muzzle */}
					<g stroke={LINE} fill={FILL}>
						<MochiBody />
					</g>
					<path fill={LINE} d={MOCHI_NOSE} />
					<g stroke={LINE} className="text-[#1f9d74]">
						<MochiShades />
					</g>
				</g>
			</g>

			{/* Front folder pocket */}
			<path
				d="M36 98C36 93 40 90 45 90H175C180 90 184 93 184 98L177 134C176 139 172 142 167 142H53C48 142 44 139 43 134Z"
				fill="var(--surface-1)"
				stroke={LINE}
				strokeWidth="5.5"
			/>

			{/* Empty dashed slot on the front pocket */}
			<rect
				x="74"
				y="108"
				width="72"
				height="20"
				rx="7"
				stroke={LINE}
				strokeOpacity="0.38"
				strokeWidth="3"
				strokeDasharray="6 6"
			/>

			{/* Left paw resting on the front rim */}
			<path
				d="M66 86C70 80 80 80 85 85C89 90 87 98 80 100C72 102 65 98 64 92C63 90 64 88 66 86Z"
				fill={FILL}
				stroke={LINE}
				strokeWidth="5"
			/>

			{/* Small paper plane accent waiting to take off */}
			<g transform="translate(174 14)">
				<g
					className="origin-[14px_14px] animate-mochi-swing motion-reduce:animate-none"
					style={{ animationDelay: "-0.7s" }}
				>
					<path
						d="M2 16L28 4L21 26L12 18Z"
						fill={GOLD}
						stroke={GOLD_LINE}
						strokeWidth="3.2"
					/>
					<path d="M12 18L28 4" stroke={GOLD_LINE} strokeWidth="2.8" />
				</g>
			</g>
		</svg>
	);
}
