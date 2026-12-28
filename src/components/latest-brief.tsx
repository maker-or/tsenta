import { useMutation, useQuery } from "convex/react";
import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useState,
} from "react";
import { toast } from "sonner";
import { useAskAgent } from "@/components/agent-prompt";
import { showUndoToast } from "@/components/app-toaster";
import { type Brief, BriefCard, BriefOnItsWay } from "@/components/brief-card";
import type { BriefState } from "@/components/logo-menu";
import { useSession } from "@/components/session";
import { briefMessage } from "@/lib/brief-ask";
import { api } from "../../convex/_generated/api";
import { localTime } from "../../convex/lib/brief";

type Latest = {
	brief: Brief | null | undefined;
	/** How far today's is. Undefined until it is known. */
	state: BriefState | undefined;
	/** They asked for today's, and it is there now: it opens by itself. */
	opens: boolean;
	onOpened: () => void;
	/** Opens today's brief. If there is none yet, it is made first. */
	ask: () => void;
};
const LatestContext = createContext<Latest | null>(null);

export function useLatestBrief() {
	const latest = useContext(LatestContext);
	if (!latest) throw new Error("useLatestBrief needs a BriefProvider");
	return latest;
}

/** The latest brief, for every place that shows it or leads to it. */
export function BriefProvider({ children }: { children: ReactNode }) {
	const { token: sessionToken } = useSession();
	const expect = useMutation(api.briefs.expect);
	const start = useMutation(api.briefs.start);
	const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const { day } = localTime(Date.now(), zone);
	const brief = useQuery(api.briefs.latest, { sessionToken });
	const status = useQuery(api.briefs.statusOn, { sessionToken, day });
	const [starting, setStarting] = useState(false);
	const [wanted, setWanted] = useState(false);

	useEffect(() => {
		void expect({ sessionToken, zone }).catch(() =>
			console.warn("Could not schedule the morning brief"),
		);
	}, [expect, sessionToken, zone]);

	async function ask() {
		setStarting(true);
		try {
			await start({ sessionToken, zone });
			setWanted(true);
		} catch {
			failed();
		} finally {
			setStarting(false);
		}
	}
	const failed = () =>
		showUndoToast("Your brief didn’t load", () => void ask(), "Try again");

	const ended = wanted && (status === "failed" || status === "empty");
	// biome-ignore lint/correctness/useExhaustiveDependencies: once for each time it ends.
	useEffect(() => {
		if (!ended) return;
		setWanted(false);
		if (status === "failed") failed();
		else toast("There’s nothing for your brief today");
	}, [ended]);

	const making = starting || (wanted && status === "pending");
	return (
		<LatestContext
			value={{
				brief,
				state:
					status === undefined
						? undefined
						: making
							? "making"
							: status === null || status === "failed"
								? "none"
								: "ready",
				opens: wanted && status === "ready" && brief?.day === day,
				onOpened: () => setWanted(false),
				ask: () => {
					if (status === "ready") setWanted(true);
					else void ask();
				},
			}}
		>
			{children}
		</LatestContext>
	);
}

/** The latest brief in its place. Until there is one nothing shows, unless they asked. */
export function LatestBrief({ banner }: { banner?: boolean }) {
	const askAgent = useAskAgent();
	const { brief, state, opens, onOpened } = useLatestBrief();
	if (state === "making") return <BriefOnItsWay banner={banner} />;
	// Its room is kept, so the page under it doesn’t jump.
	if (brief === undefined && banner) return <div className="h-43" />;
	if (!brief) return null;
	return (
		<BriefCard
			key={brief.id}
			banner={banner}
			brief={brief}
			opens={opens}
			onOpened={onOpened}
			onAsk={(item) => askAgent(briefMessage(brief.id, item))}
		/>
	);
}
