import { type ReactNode, useEffect, useState } from "react";
import {
	AboutToChangeContext,
	MochiAgentContext,
} from "@/components/mochi-picture";
import { SwapIcon } from "@/lib/icons-keyline";
import type { MochiAgent } from "@/lib/mochi-agents";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

const ABOUT: Record<MochiAgent, string> = {
	general: "jobs",
	interviews: "interviews",
	connections: "referrals",
};

/** A few quiet words above the Mochi who takes over. Its change of costume says the rest. */
export function MochiHandoff({
	to,
	pending = false,
}: {
	to: MochiAgent;
	/** It has taken over, but hasn't said anything yet. */
	pending?: boolean;
}) {
	const { size } = useSizeContext();
	return (
		<output
			className={cn(
				typeClass("caption", size),
				"flex w-full items-center justify-center gap-1.5 text-muted-foreground",
			)}
		>
			<SwapIcon size={14} className="shrink-0" />
			<span className={cn(pending && "shimmer-text")}>
				{pending ? "Switching" : "Switched"} to {ABOUT[to]}
			</span>
		</output>
	);
}

/** Long enough to see who it was. */
const BEFORE_CHANGING_MS = 300;

/**
 * The row of the Mochi who takes over. When it comes in before a word is said, it still
 * wears what the last one wore, and changes in front of them. Otherwise, as in a chat
 * opened again, it has changed already.
 */
export function ChangesCostume({
	from,
	to,
	live,
	children,
}: {
	from: MochiAgent | null;
	to: MochiAgent;
	/** Read once, when the row comes in. */
	live: boolean;
	children: ReactNode;
}) {
	const [changing, setChanging] = useState(live && from !== null);
	useEffect(() => {
		if (!changing) return;
		const timer = window.setTimeout(
			() => setChanging(false),
			BEFORE_CHANGING_MS,
		);
		return () => window.clearTimeout(timer);
	}, [changing]);
	return (
		<MochiAgentContext value={changing && from ? from : to}>
			<AboutToChangeContext value={changing}>{children}</AboutToChangeContext>
		</MochiAgentContext>
	);
}
