import { ConvexProvider, type ConvexReactClient } from "convex/react";
import {
	type FunctionArgs,
	type FunctionReturnType,
	getFunctionName,
} from "convex/server";
import { ConvexError } from "convex/values";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { AskAgentContext } from "@/components/agent-prompt";
import { type Dashboard, DashboardContext } from "@/components/dashboard-data";
import { SessionContext } from "@/components/session";
import type { api } from "../../convex/_generated/api";
import type { AppErrorCode } from "../../convex/lib/errors";

type Calls = typeof api.applications &
	Pick<typeof api.dashboard, "jobDescription">;
/** Made-up answers. Typed by the real functions, so the two can't drift apart. */
export type Answers = {
	[K in keyof Calls]?: (
		args: FunctionArgs<Calls[K]>,
	) => FunctionReturnType<Calls[K]> | Promise<FunctionReturnType<Calls[K]>>;
};

export const never = () => new Promise<never>(() => {});
export const wait = (ms: number) =>
	new Promise<void>((done) => window.setTimeout(done, ms));
export const failure = (code: AppErrorCode, message: string) =>
	new ConvexError({ code, message });

const noChatHere = () => {
	toast("In the app, this opens a chat with Mochi.");
};
const SESSION = {
	token: "",
	email: "sam.rivera@example.com",
	mode: "sandbox" as const,
	async setMode() {},
	tourSeen: true,
	async markTourSeen() {},
	signOut() {},
};
const DASHBOARD: Omit<Dashboard, "balance" | "updateBalance"> = {
	jobs: { status: "loading" },
	months: { status: "loading" },
	firstName: { status: "ready", data: "Sam" },
	reload() {},
	refreshMonths() {},
};

/**
 * What the app's components need around them, with nothing behind it. It has no
 * address to call, so nothing in here can reach Convex, Tsenta or an employer.
 */
export function PretendBackend({
	answers = {},
	dashboard,
	children,
}: {
	answers?: Answers;
	dashboard?: Partial<Dashboard>;
	children: ReactNode;
}) {
	const [coins, setCoins] = useState(25);
	const [client] = useState(() => ({
		async action(
			...[reference, args]: Parameters<ConvexReactClient["action"]>
		) {
			const name = getFunctionName(reference).replace(/^\w+:/, "");
			const answer = answers[name as keyof Answers] as
				| ((args: unknown) => unknown)
				| undefined;
			if (!answer) {
				throw failure("unavailable", `Nothing is set up here for ${name}.`);
			}
			return await answer(args);
		},
		/** Nothing is saved here. */
		async mutation() {
			return null;
		},
	}));
	return (
		<ConvexProvider client={client as unknown as ConvexReactClient}>
			<SessionContext.Provider value={SESSION}>
				<DashboardContext.Provider
					value={{
						...DASHBOARD,
						balance: { status: "ready", data: coins },
						updateBalance: setCoins,
						...dashboard,
					}}
				>
					<AskAgentContext.Provider value={noChatHere}>
						{children}
					</AskAgentContext.Provider>
				</DashboardContext.Provider>
			</SessionContext.Provider>
		</ConvexProvider>
	);
}
