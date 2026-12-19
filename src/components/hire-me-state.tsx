import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const CONTACT_EMAIL = "harshith10295032@gmail.com";

export function HireMeState({
	tab,
	onBack,
}: {
	tab: string;
	onBack: () => void;
}) {
	const { size } = useSizeContext();
	const reduced = useReducedMotion();
	const [copied, setCopied] = useState(false);
	const resetTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (resetTimerRef.current !== null) {
				window.clearTimeout(resetTimerRef.current);
			}
		};
	}, []);

	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(CONTACT_EMAIL);
			setCopied(true);
			if (resetTimerRef.current !== null) {
				window.clearTimeout(resetTimerRef.current);
			}
			resetTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
		} catch {
			window.location.href = `mailto:${CONTACT_EMAIL}`;
		}
	}

	return (
		<motion.section
			key={tab}
			aria-labelledby="hire-me-heading"
			initial={{ opacity: 0, y: reduced ? 0 : 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
			className="flex min-h-[60svh] flex-col items-center justify-center gap-2 px-6 py-16 text-center"
		>
			<img
				src="/hire-me-meme.png"
				alt="Young Michael Scott awkwardly shaking hands with Ed Truck"
				width={260}
				height={252}
				className="mb-2 h-auto w-[220px] select-none object-contain sm:w-[260px]"
			/>
			<h1
				id="hire-me-heading"
				className={cn(typeClass("title", size), "text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				Hire me to complete
			</h1>
			<div className="mt-4 flex flex-wrap items-center justify-center gap-2">
				<Button variant="primary" onClick={handleCopy}>
					{copied ? "Copied" : "Copy email"}
				</Button>
				<Button variant="secondary" onClick={onBack}>
					Back to Dashboard
				</Button>
			</div>
		</motion.section>
	);
}
