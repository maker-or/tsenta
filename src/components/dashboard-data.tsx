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
import { errorCode, errorMessage, useSession } from "@/components/session";
import { api } from "../../convex/_generated/api";

type DashboardData = FunctionReturnType<typeof api.dashboard.load>;
type Loaded<S> = S extends { ok: true; data: infer T } ? T : never;

/** What a part of the dashboard has to show right now. */
export type Part<T> =
	| { status: "loading" }
	| { status: "error"; message: string; unreachable?: boolean }
	| { status: "ready"; data: T };

export type Dashboard = {
	[K in keyof DashboardData]: Part<Loaded<DashboardData[K]>>;
} & {
	reload: () => unknown;
	/** Applications left, after something used one or gave one back. */
	updateBalance: (balance: number) => void;
	/** Counts the months again, after something was sent. */
	refreshMonths: () => void;
};

export type JobMatch = Loaded<DashboardData["jobs"]>["items"][number];

/** Exported for the components page, which brings its own data. */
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
	const [error, setError] = useState<{
		message: string;
		unreachable: boolean;
	} | null>(null);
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
			if (request !== latestRequest.current) return;
			setError({
				message: errorMessage(cause),
				unreachable: errorCode(cause) === "unavailable",
			});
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

	const loadMonths = useAction(api.dashboard.months);
	const latestMonths = useRef(0);
	const refreshMonths = useCallback(() => {
		const request = ++latestMonths.current;
		const page = latestRequest.current;
		loadMonths({ sessionToken: token })
			.then((months) => {
				// A newer count, or a newer page, knows better.
				if (request !== latestMonths.current) return;
				if (page !== latestRequest.current) return;
				setData((old) => old && { ...old, months: { ok: true, data: months } });
			})
			// The old numbers stay until the next time.
			.catch(() => {});
	}, [loadMonths, token]);

	const value = useMemo<Dashboard>(() => {
		function part<K extends keyof DashboardData>(
			key: K,
		): Part<Loaded<DashboardData[K]>> {
			if (error) return { status: "error", ...error };
			const section = data?.[key];
			if (!section) return { status: "loading" };
			return section.ok
				? {
						status: "ready",
						data: section.data as Loaded<DashboardData[K]>,
					}
				: {
						status: "error",
						message: section.message,
						unreachable: section.unreachable,
					};
		}
		return {
			jobs: part("jobs"),
			balance: part("balance"),
			months: part("months"),
			firstName: part("firstName"),
			reload,
			updateBalance,
			refreshMonths,
		};
	}, [data, error, reload, updateBalance, refreshMonths]);

	return (
		<DashboardContext.Provider value={value}>
			{children}
		</DashboardContext.Provider>
	);
}
