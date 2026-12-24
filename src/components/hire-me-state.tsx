import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { HomeTab } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const CONTACT_EMAIL = "harshith10295032@gmail.com";

/** The tabs nobody has built yet. */
export type EmptyTab = Exclude<HomeTab, "Profile">;

const PITCHES: Record<
	EmptyTab,
	{ image: string; alt: string; title: string; text: string }
> = {
	"Browse jobs": {
		image: "empty-wallet",
		alt: "A wide-eyed cat holding out an empty wallet",
		title: "I’m browsing for a job too",
		text: "Hire me, and this page and my wallet both fill up.",
	},
	"Auto Apply": {
		image: "strong-mona-lisa",
		alt: "The Mona Lisa with enormous muscles",
		title: "I do the heavy lifting",
		text: "Consider this me, auto-applying to you.",
	},
	Tracker: {
		image: "harold",
		alt: "Hide the Pain Harold, smiling through it",
		title: "Offers so far: 0",
		text: "I’m fine. Hire me and we’ll both have something to track.",
	},
	Networking: {
		image: "handshake",
		alt: "Young Michael Scott awkwardly shaking hands with Ed Truck",
		title: "This is me networking",
		text: "Hire me before the handshake gets any longer.",
	},
	Interview: {
		image: "puppy-in-suit",
		alt: "A serious puppy straightening its suit",
		title: "I even wore the suit",
		text: "Ask me anything. “When can you start?” is a good one.",
	},
};

/** In place of a tab that isn't built: a meme, and its builder asking for the job. */
export function HireMeState({
	tab,
	onBack,
}: {
	tab: EmptyTab;
	onBack: () => void;
}) {
	const { size } = useSizeContext();
	const { image, alt, title, text } = PITCHES[tab];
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
				src={`/memes/${image}.webp`}
				alt={alt}
				className="mb-4 h-[210px] w-auto select-none sm:h-[250px]"
			/>
			<h1
				id="hire-me-heading"
				className={cn(typeClass("title", size), "text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				{title}
			</h1>
			<p
				className={cn(
					typeClass("body", size),
					"max-w-[320px] text-balance text-muted-foreground",
				)}
			>
				{text}
			</p>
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
