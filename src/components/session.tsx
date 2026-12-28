import { usePostHog } from "@posthog/react";
import {
	ConvexProvider,
	ConvexReactClient,
	useMutation,
	useQuery,
} from "convex/react";
import { ConvexError } from "convex/values";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import { MochiScene } from "@/components/mochi-scene";
import { SignIn } from "@/components/sign-in";
import { CandyMark } from "@/components/tsenta-logo";
import { forgetKept, keepFor } from "@/lib/kept";
import { watchUse } from "@/lib/watch-use";
import { api } from "../../convex/_generated/api";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

function requireClient() {
	if (!convex) {
		throw new Error("VITE_CONVEX_URL is missing. Run `bunx convex dev` once.");
	}
	return convex;
}

const STORAGE_KEY = "tsenta-session";
/** The person's first name, kept so a greeting needn't wait for it. */
export const FIRST_NAME_KEY = {
	live: "tsenta-first-name-live",
	sandbox: "tsenta-first-name-dummy",
};

export type Mode = "live" | "sandbox";

interface Session {
	token: string;
	email: string;
	/** The real Tsenta, or made-up jobs and people. */
	mode: Mode;
	setMode: (mode: Mode) => Promise<unknown>;
	/** Whether the person has finished or dismissed the product walkthrough. */
	tourSeen: boolean;
	markTourSeen: () => Promise<unknown>;
	signOut: () => void;
}

/** Exported for the components page, which has nobody signed in. */
export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
	const session = useContext(SessionContext);
	if (!session) throw new Error("useSession needs a signed-in user.");
	return session;
}

/** The message to show for a failed Convex call. */
export function errorCode(error: unknown): string | null {
	const data = error instanceof ConvexError ? error.data : null;
	return data && typeof data === "object" && "code" in data
		? String(data.code)
		: null;
}

export function errorMessage(error: unknown): string {
	const data = error instanceof ConvexError ? error.data : null;
	return data && typeof data === "object" && "message" in data
		? String(data.message)
		: "Something went wrong. Try again.";
}

function writeToken(token: string | null) {
	if (!token) forgetKept();
	try {
		if (token) window.localStorage.setItem(STORAGE_KEY, token);
		else {
			window.localStorage.removeItem(STORAGE_KEY);
			window.localStorage.removeItem(FIRST_NAME_KEY.live);
			window.localStorage.removeItem(FIRST_NAME_KEY.sandbox);
			// Where it was kept before there were two.
			window.localStorage.removeItem("tsenta-first-name");
		}
	} catch {
		// Storage can be unavailable (private mode): the session lasts this visit.
	}
}

/** How long our server may take before the logo gives way to an explanation. */
const CONNECT_MS = 8_000;

/** The logo, or that there is no connection. Convex keeps trying by itself.
 * `stayAt` holds it at one of the two, to look at on the components page. */
export function Connecting({ stayAt }: { stayAt?: "logo" | "offline" }) {
	const [late, setLate] = useState(stayAt === "offline");
	useEffect(() => {
		if (stayAt) return;
		const timer = window.setTimeout(() => setLate(true), CONNECT_MS);
		return () => window.clearTimeout(timer);
	}, [stayAt]);
	return (
		<main
			aria-busy={!late}
			className="grid min-h-dvh place-items-center bg-surface-1"
		>
			{late ? (
				<MochiScene kind="offline" />
			) : (
				<>
					<CandyMark className="h-16" />
					<span className="sr-only">Loading</span>
				</>
			)}
		</main>
	);
}

function SessionGate({ children }: { children: ReactNode }) {
	// undefined until the browser's storage has been read.
	const [token, setTokenState] = useState<string | null>();
	const [ended, setEnded] = useState(false);
	const user = useQuery(
		api.auth.currentUser,
		token ? { sessionToken: token } : "skip",
	);
	const endSession = useMutation(api.auth.signOut);
	const changeMode = useMutation(api.auth.setMode);
	const seeTour = useMutation(api.auth.markTourSeen);
	const posthog = usePostHog();

	const setToken = useCallback((next: string | null) => {
		writeToken(next);
		setTokenState(next);
	}, []);

	useEffect(() => {
		try {
			setTokenState(window.localStorage.getItem(STORAGE_KEY));
		} catch {
			setTokenState(null);
		}
	}, []);

	// The server no longer knows this session: it expired, or Tsenta ended the
	// connection. Heard at once, on any page, and signing in returns to that page.
	useEffect(() => {
		if (token && user === null) {
			posthog.reset();
			setEnded(true);
			setToken(null);
		}
	}, [token, user, setToken, posthog]);

	const userId = user?.id;
	const email = user?.email;

	useEffect(
		() => watchUse((event, about) => posthog.capture(event, about)),
		[posthog],
	);

	const mode = user?.mode;

	// Covers both a fresh sign-in and a return visit with a kept session. The email
	// is only for telling people apart in PostHog. Every event says which data it is about.
	useEffect(() => {
		if (!userId || !email || !mode) return;
		posthog.identify(userId, { email });
		posthog.register({ mode });
	}, [userId, email, mode, posthog]);

	const tourSeen = user?.tourSeen ?? true;
	const session = useMemo<Session | null>(
		() =>
			token && email && mode
				? {
						token,
						email,
						mode,
						setMode: (next) => changeMode({ sessionToken: token, mode: next }),
						tourSeen,
						markTourSeen: () => seeTour({ sessionToken: token }),
						signOut: () => {
							setEnded(false);
							void endSession({ sessionToken: token }).catch(() => {});
							// Before the reset, so it belongs to them.
							posthog.capture("signed_out");
							posthog.reset();
							setToken(null);
						},
					}
				: null,
		[
			token,
			email,
			mode,
			tourSeen,
			endSession,
			changeMode,
			seeTour,
			setToken,
			posthog,
		],
	);

	if (token === null) {
		return (
			<SignIn
				ended={ended}
				onSignedIn={(next) => {
					setEnded(false);
					setToken(next);
				}}
			/>
		);
	}
	if (!session) return <Connecting />;
	// Before anything on the page reads them.
	keepFor(`${session.email} ${session.mode}`);
	return (
		// Nothing on the page carries over from one mode to the other.
		<SessionContext.Provider key={session.mode} value={session}>
			{children}
		</SessionContext.Provider>
	);
}

export function SessionProvider({ children }: { children: ReactNode }) {
	return (
		<ConvexProvider client={requireClient()}>
			<SessionGate>{children}</SessionGate>
		</ConvexProvider>
	);
}
