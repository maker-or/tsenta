import { usePostHog } from "@posthog/react";
import { motion, useReducedMotion } from "motion/react";
import { type CSSProperties, useContext, useState } from "react";
import { GoldCoin } from "@/components/coin-badge";
import { SessionContext } from "@/components/session";
import { Button } from "@/components/ui/button";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { openTsenta } from "@/lib/tsenta-site";
import { cn } from "@/lib/utils";

interface UpgradeCreditsCardProps {
	count: number;
	className?: string;
}

const UPGRADE_BUTTON_STYLE = {
	"--tint": "var(--surface-3)",
	"--tint-hover":
		"color-mix(in oklab, var(--surface-3) 94%, var(--foreground))",
} as CSSProperties;

export function UpgradeCreditsCard({
	count,
	className,
}: UpgradeCreditsCardProps) {
	const { size } = useSizeContext();
	const posthog = usePostHog();
	// The components page has no token.
	const token = useContext(SessionContext)?.token;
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
				"flex w-full items-center gap-2 rounded-full border border-black/[0.06] bg-accent/70 p-1.5 pl-2 dark:border-white/[0.08]",
				className,
			)}
		>
			<GoldCoin
				flipCount={flipCount}
				isHovered={isHovered}
				className="size-7 shrink-0"
			/>

			<p
				className={cn(
					typeClass("caption", size),
					"min-w-0 flex-1 truncate text-foreground/60",
				)}
				style={{ fontVariationSettings: fontWeights.normal }}
			>
				<strong
					className="text-foreground tabular-nums"
					style={{ fontVariationSettings: fontWeights.bold }}
				>
					{count}
				</strong>{" "}
				<span className="sr-only">{count === 1 ? "coin" : "coins"} </span>
				left
			</p>

			<Button
				variant="secondary"
				size="compact"
				onClick={() => {
					if (token) {
						posthog.capture("upgrade_clicked", {
							source: "credits_card",
							coins_left: count,
						});
					}
					openTsenta("pricing");
				}}
				style={UPGRADE_BUTTON_STYLE}
				className="shrink-0 border border-black/[0.06] dark:border-white/[0.08]"
			>
				Upgrade
			</Button>
		</motion.div>
	);
}
