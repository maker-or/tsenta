import { createContext, useContext, useEffect, useState } from "react";
import { MochiScene } from "@/components/mochi-scene";
import { MochiThinking } from "@/components/mochi-thinking";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

/**
 * How long Tsenta may be silent before Mochi says so, and how long Mochi's own words
 * can take. The components page sets these to no time or forever, to hold a state.
 */
export const PatienceContext = createContext({
	tsenta: 20_000,
	mochi: 30_000,
});

/** True once `key` has stayed the same for too long. Null means not waiting. */
function useSilence(key: string | null) {
	const { tsenta: patience } = useContext(PatienceContext);
	const [quiet, setQuiet] = useState<string | null>(null);
	useEffect(() => {
		if (key === null || patience === Infinity) return;
		let timer: number | undefined;
		// The app asks Tsenta nothing while its tab is hidden, so that doesn't count.
		const start = () => {
			window.clearTimeout(timer);
			setQuiet(null);
			if (!document.hidden) {
				timer = window.setTimeout(() => setQuiet(key), patience);
			}
		};
		start();
		document.addEventListener("visibilitychange", start);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener("visibilitychange", start);
		};
	}, [key, patience]);
	return key !== null && quiet === key;
}

/** What Mochi is waiting to hear from Tsenta. */
export type Waiting = {
	/** Changes whenever Tsenta answers, which starts the wait again. */
	key: string;
	/** Asks again now, where the app can. */
	onCheck?: () => unknown;
};

function MochiBusy() {
	const { size } = useSizeContext();
	const { mochi: patience } = useContext(PatienceContext);
	const [slow, setSlow] = useState(false);
	useEffect(() => {
		if (patience === Infinity) return;
		const timer = window.setTimeout(() => setSlow(true), patience);
		return () => window.clearTimeout(timer);
	}, [patience]);
	return (
		<div className="flex flex-wrap items-center gap-3">
			<MochiThinking />
			{slow && (
				<p className={cn(typeClass("body", size), "text-muted-foreground")}>
					Still on it. This one is taking a while.
				</p>
			)}
		</div>
	);
}

/** Mochi thinking, until Tsenta has been silent for too long. */
export function MochiWaiting({ on }: { on?: Waiting | null }) {
	const silent = useSilence(on?.key ?? null);
	if (!on) return <MochiBusy />;
	if (!silent) return <MochiThinking />;
	return (
		<MochiScene
			kind="lost"
			action={on?.onCheck && "Try again"}
			onAction={on?.onCheck}
		/>
	);
}
