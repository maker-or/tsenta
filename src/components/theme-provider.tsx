import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";

// Class-strategy theme provider for this Vite/TanStack app: the role
// next-themes plays in the Next.js Fluid starter. Tokens read `.dark` on
// <html>, the default is light, and pressing D flips light and dark.

export type Theme = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
	theme: Theme;
	resolvedTheme: ResolvedTheme;
	setTheme: (theme: Theme) => void;
	/** Only here, for a choice made and saved in another window. */
	applyTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
	theme: "light",
	resolvedTheme: "light",
	setTheme: () => {},
	applyTheme: () => {},
});

export const THEME_KEY = "tsenta-theme";
// Match --surface-1 (top chrome background) so mobile status bars blend seamlessly.
const THEME_COLORS: Record<ResolvedTheme, string> = {
	light: "#FAFAFA",
	dark: "#171717",
};

function syncThemeColorMeta(resolved: ResolvedTheme) {
	const color = THEME_COLORS[resolved];
	const tags = document.querySelectorAll<HTMLMetaElement>(
		'meta[name="theme-color"]',
	);
	if (tags.length === 0) {
		const meta = document.createElement("meta");
		meta.name = "theme-color";
		meta.content = color;
		document.head.appendChild(meta);
		return;
	}
	for (const tag of tags) {
		tag.content = color;
	}
}

function systemTheme(): ResolvedTheme {
	if (typeof window === "undefined") return "light";
	return window.matchMedia("(prefers-color-scheme: dark)").matches
		? "dark"
		: "light";
}

export function ThemeProvider({
	children,
	defaultTheme = "light",
}: {
	children: ReactNode;
	defaultTheme?: Theme;
}) {
	const [theme, setThemeState] = useState<Theme>(defaultTheme);
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
		try {
			const stored = window.localStorage.getItem(THEME_KEY);
			if (stored === "system" || stored === "light" || stored === "dark") {
				setThemeState(stored);
			}
		} catch {
			// Storage can be unavailable (private mode); the default stands.
		}
	}, []);

	const resolvedTheme: ResolvedTheme =
		theme === "system" ? (mounted ? systemTheme() : "light") : theme;

	useEffect(() => {
		const root = document.documentElement;
		root.classList.toggle("dark", resolvedTheme === "dark");
		root.style.colorScheme = resolvedTheme;
		syncThemeColorMeta(resolvedTheme);
	}, [resolvedTheme]);

	// Keep a "system" choice live when the OS preference changes.
	useEffect(() => {
		if (theme !== "system") return;
		const query = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => {
			const root = document.documentElement;
			const next = query.matches ? "dark" : "light";
			root.classList.toggle("dark", next === "dark");
			root.style.colorScheme = next;
			syncThemeColorMeta(next);
		};
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, [theme]);

	const setTheme = useCallback((next: Theme) => {
		setThemeState(next);
		try {
			window.localStorage.setItem(THEME_KEY, next);
		} catch {
			// Ignore: theme still applies for this session.
		}
	}, []);

	// D flips between light and dark, unless typing in a field.
	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if (event.defaultPrevented || event.repeat) return;
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			if (event.key.toLowerCase() !== "d") return;
			const target = event.target;
			if (
				target instanceof HTMLElement &&
				(target.isContentEditable ||
					["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
			) {
				return;
			}
			setTheme(resolvedTheme === "dark" ? "light" : "dark");
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [resolvedTheme, setTheme]);

	const value = useMemo<ThemeContextValue>(
		() => ({ theme, resolvedTheme, setTheme, applyTheme: setThemeState }),
		[theme, resolvedTheme, setTheme],
	);

	return (
		<ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
	);
}

export function useTheme() {
	return useContext(ThemeContext);
}
