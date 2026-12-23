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
import { SignIn } from "@/components/sign-in";
import { TsentaLogo } from "@/components/tsenta-logo";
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
export const FIRST_NAME_KEY = "tsenta-first-name";

interface Session {
	token: string;
	email: string;
	signOut: () => void;
}

const SessionContext = createContext<Session | null>(null);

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
	try {
		if (token) window.localStorage.setItem(STORAGE_KEY, token);
		else {
			window.localStorage.removeItem(STORAGE_KEY);
			window.localStorage.removeItem(FIRST_NAME_KEY);
		}
	} catch {
		// Storage can be unavailable (private mode): the session lasts this visit.
	}
}

function SessionGate({ children }: { children: ReactNode }) {
	// undefined until the browser's storage has been read.
	const [token, setTokenState] = useState<string | null>();
	const user = useQuery(
		api.auth.currentUser,
		token ? { sessionToken: token } : "skip",
	);
	const endSession = useMutation(api.auth.signOut);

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

	// The server no longer knows this session: expired or signed out elsewhere.
	useEffect(() => {
		if (token && user === null) setToken(null);
	}, [token, user, setToken]);

	const email = user?.email;
	const session = useMemo<Session | null>(
		() =>
			token && email
				? {
						token,
						email,
						signOut: () => {
							void endSession({ sessionToken: token }).catch(() => {});
							setToken(null);
						},
					}
				: null,
		[token, email, endSession, setToken],
	);

	if (token === null) return <SignIn onSignedIn={setToken} />;
	if (!session) {
		return (
			<main
				aria-busy="true"
				className="grid min-h-dvh place-items-center bg-surface-1"
			>
				<TsentaLogo className="h-11" />
				<span className="sr-only">Loading</span>
			</main>
		);
	}
	return (
		<SessionContext.Provider value={session}>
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
