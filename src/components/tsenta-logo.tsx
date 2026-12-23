import { useId } from "react";
import { fontWeights } from "@/lib/font-weight";
import { cn } from "@/lib/utils";

const MARK = "M11 1.5 20.5 18.5H16L11 9.4 6 18.5H1.5L11 1.5Z";

interface TsentaLogoProps {
	className?: string;
}

export function TsentaLogo({ className }: TsentaLogoProps) {
	return (
		<div
			className={cn(
				"inline-flex shrink-0 select-none items-center gap-2.5",
				className,
			)}
		>
			<TsentaMark className="h-[18px] w-auto shrink-0 text-black dark:text-foreground" />
			<span
				className="-mt-[1px] text-[22px] leading-none tracking-[-0.025em] text-[#173228] dark:text-[#d8eae2]"
				style={{ fontVariationSettings: fontWeights.normal }}
			>
				tsenta
			</span>
		</div>
	);
}

export function TsentaMark({ className }: TsentaLogoProps) {
	return (
		<svg
			viewBox="0 0 22 20"
			fill="none"
			aria-hidden="true"
			className={className}
		>
			<path fill="currentColor" d={MARK} />
		</svg>
	);
}

/** How far apart the stripes are. `candy-stripes` in styles.css moves them by this much. */
const STRIPE_GAP = 4.4;

/**
 * The logo as a candy cane, with stripes climbing both legs to the tip. They are pink,
 * not white, so the logo keeps its shape on a white page.
 */
export function CandyMark({ className }: TsentaLogoProps) {
	const clip = useId();
	return (
		<svg
			viewBox="0 0 22 20"
			fill="none"
			aria-hidden="true"
			className={className}
		>
			<clipPath id={clip}>
				<path d={MARK} />
			</clipPath>
			<g clipPath={`url(#${clip})`}>
				<path fill="#e41e20" d="M0 0h22v20H0z" />
				<g className="candy-stripes" stroke="#f4a9c7" strokeWidth="1.8">
					{Array.from({ length: 7 }, (_, index) => {
						const y = index * STRIPE_GAP - 2;
						return <path key={y} d={`M0 ${y + 5}L11 ${y}L22 ${y + 5}`} />;
					})}
				</g>
			</g>
		</svg>
	);
}
