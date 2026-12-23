import { useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { showRefreshToast } from "@/components/app-toaster";
import { errorMessage, useSession } from "@/components/session";
import { api } from "../../convex/_generated/api";

type DashboardData = FunctionReturnType<typeof api.dashboard.load>;
type Loaded<S> = S extends { ok: true; data: infer T } ? T : never;

/** What a part of the dashboard has to show right now. */
export type Part<T> =
	| { status: "loading" }
	| { status: "error"; message: string }
	| { status: "ready"; data: T };

type Dashboard = {
	[K in keyof DashboardData]: Part<Loaded<DashboardData[K]>>;
} & {
	reload: () => void;
	/** Applications left, after something used one or gave one back. */
	updateBalance: (balance: number) => void;
};

export type JobMatch = Loaded<DashboardData["jobs"]>["items"][number];

export const DashboardContext = createContext<Dashboard | null>(null);
const NO_JOBS: JobMatch[] = [];

export function useDashboard(): Dashboard {
	const dashboard = useContext(DashboardContext);
	if (!dashboard) throw new Error("useDashboard needs DashboardProvider.");
	return dashboard;
}

export function useJobs(): JobMatch[] {
	const { jobs } = useDashboard();
	return jobs.status === "ready" ? jobs.data.items : NO_JOBS;
}

export function DashboardProvider({ children }: { children: ReactNode }) {
	const { token } = useSession();
	const load = useAction(api.dashboard.load);
	const [data, setData] = useState<DashboardData | null>(null);
	const [error, setError] = useState<string | null>(null);
	const latestRequest = useRef(0);

	const reload = useCallback(async () => {
		const request = ++latestRequest.current;
		setData(null);
		setError(null);
		try {
			const next = await load({ sessionToken: token });
			if (request !== latestRequest.current) return;
			setData(next);
			if (Object.values(next).every((part) => part.ok)) {
				showRefreshToast(Date.now());
			}
		} catch (cause) {
			if (request === latestRequest.current) setError(errorMessage(cause));
		}
	}, [load, token]);

	useEffect(() => {
		void reload();
		return () => {
			latestRequest.current++;
		};
	}, [reload]);

	const updateBalance = useCallback((balance: number) => {
		setData((old) => old && { ...old, balance: { ok: true, data: balance } });
	}, []);

	const value = useMemo<Dashboard>(() => {
		function part<K extends keyof DashboardData>(
			key: K,
		): Part<Loaded<DashboardData[K]>> {
			if (error) return { status: "error", message: error };
			const section = data?.[key];
			if (!section) return { status: "loading" };
			return section.ok
				? {
						status: "ready",
						data: section.data as Loaded<DashboardData[K]>,
					}
				: { status: "error", message: section.message };
		}
		return {
			jobs: part("jobs"),
			balance: part("balance"),
			months: part("months"),
			firstName: part("firstName"),
			reload,
			updateBalance,
		};
	}, [data, error, reload, updateBalance]);

	return (
		<DashboardContext.Provider value={value}>
			{children}
		</DashboardContext.Provider>
	);
}
