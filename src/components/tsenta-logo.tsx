import { fontWeights } from "@/lib/font-weight";
import { cn } from "@/lib/utils";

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
			<path
				fill="currentColor"
				d="M11 1.5 20.5 18.5H16L11 9.4 6 18.5H1.5L11 1.5Z"
			/>
		</svg>
	);
}
