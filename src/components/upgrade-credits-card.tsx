import { motion, useReducedMotion } from "motion/react";
import { type CSSProperties, useState } from "react";
import { GoldCoin } from "@/components/coin-badge";
import { Button } from "@/components/ui/button";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

interface UpgradeCreditsCardProps {
	count?: number;
	onUpgrade?: () => void;
	className?: string;
}

const UPGRADE_BUTTON_STYLE = {
	"--tint": "var(--surface-3)",
	"--tint-hover":
		"color-mix(in oklab, var(--surface-3) 94%, var(--foreground))",
} as CSSProperties;

export function UpgradeCreditsCard({
	count = 25,
	onUpgrade,
	className,
}: UpgradeCreditsCardProps) {
	const { size } = useSizeContext();
	const prefersReducedMotion = useReducedMotion();
	const [flipCount, setFlipCount] = useState(0);
	const [isHovered, setIsHovered] = useState(false);

	const coinWord = count === 1 ? "coin" : "coins";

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
				"flex w-full flex-col items-center gap-3 rounded-[20px] border border-black/[0.06] bg-accent/70 px-3.5 pt-4 pb-3 text-center dark:border-white/[0.08]",
				className,
			)}
		>
			<GoldCoin
				flipCount={flipCount}
				isHovered={isHovered}
				className="size-12"
			/>

			<p
				className={cn(
					typeClass("caption", size),
					"max-w-[21ch] leading-snug text-foreground/60",
				)}
				style={{ fontVariationSettings: fontWeights.normal }}
			>
				You have only{" "}
				<strong
					className="text-foreground"
					style={{ fontVariationSettings: fontWeights.bold }}
				>
					{count}
				</strong>{" "}
				{coinWord} left, upgrade to continue your job hunt
			</p>

			<Button
				variant="secondary"
				size="default"
				onClick={onUpgrade}
				style={UPGRADE_BUTTON_STYLE}
				className="w-full border border-black/[0.06] dark:border-white/[0.08]"
			>
				Upgrade
			</Button>
		</motion.div>
	);
}
