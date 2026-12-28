import { PostHogProvider } from "@posthog/react";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { Providers } from "../components/providers";
import {
	HIDDEN_PARTS,
	maskAttribute,
	maskText,
	oneChatPage,
} from "../lib/watch-use";
import appCss from "../styles.css?url";

// The only font is Allo (the allo-font package, imported in styles.css):
// a variable font with wght, opsz, and ROND axes, so Fluid's label weight
// animations keep working.
export const Route = createRootRoute({
	head: () => ({
		meta: [
			{
				charSet: "utf-8",
			},
			{
				name: "viewport",
				content:
					"width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
			},
			{
				name: "color-scheme",
				content: "light",
			},
			// The app starts light, also on a phone set to dark. ThemeProvider
			// changes this when they switch.
			{
				name: "theme-color",
				content: "#FAFAFA",
			},
			{
				title: "Tsenta",
			},
			{
				name: "description",
				content: "Find jobs, see why they fit, and apply with your approval.",
			},
		],
		links: [
			{
				rel: "stylesheet",
				href: appCss,
			},
		],
	}),
	shellComponent: RootDocument,
});

const posthogToken = (
	import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN as string | undefined
)?.trim();
const posthogHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST as
	| string
	| undefined;

if (typeof window !== "undefined" && !posthogToken && import.meta.env.DEV) {
	console.error(
		new Error(
			"VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
		),
	);
}

function RootDocument({ children }: { children: ReactNode }) {
	const app = <Providers>{children}</Providers>;
	return (
		<html
			lang="en"
			className="font-sans"
			// The accent: focus rings, the switch track and every accented
			// detail read --fluid-accent. This is the one place it is set.
			style={{ "--fluid-accent": "#535151" } as CSSProperties}
		>
			<head>
				<HeadContent />
			</head>
			<body>
				{posthogToken ? (
					<PostHogProvider
						apiKey={posthogToken}
						options={{
							api_host: posthogHost,
							defaults: "2026-08-30",
							// Resumes, mail and answers are on screen, and an email link holds the
							// whole message, so PostHog never reads the page itself: presses come from
							// watchUse, and a recording shows only our own words (lib/watch-use.ts).
							autocapture: false,
							rageclick: false,
							capture_dead_clicks: false,
							// Only where on the page someone pressed, moved or scrolled.
							capture_heatmaps: true,
							before_send: oneChatPage,
							session_recording: {
								maskAllInputs: true,
								maskTextSelector: "*",
								maskTextFn: maskText,
								maskAttributeFn: maskAttribute,
								blockSelector: HIDDEN_PARTS,
								captureJsonLd: false,
								recordHeaders: false,
								recordBody: false,
							},
							enable_recording_console_log: false,
							capture_exceptions: true,
							// PostHog Logs: lines written with posthog.logger.
							logs: { serviceName: "tsenta-web" },
							// Ties server events to the browser's person and session.
							tracing_headers:
								typeof window !== "undefined" ? [window.location.hostname] : [],
						}}
					>
						{app}
					</PostHogProvider>
				) : (
					app
				)}
				<Scripts />
			</body>
		</html>
	);
}
