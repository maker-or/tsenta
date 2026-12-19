import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { Providers } from "../components/providers";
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
				content: "light dark",
			},
			{
				name: "theme-color",
				media: "(prefers-color-scheme: light)",
				content: "#FAFAFA",
			},
			{
				name: "theme-color",
				media: "(prefers-color-scheme: dark)",
				content: "#171717",
			},
			{
				title: "tsenta — visual exploration",
			},
			{
				name: "description",
				content:
					"A visual exploration dashboard built entirely with Fluid Functionalism components.",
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

function RootDocument({ children }: { children: ReactNode }) {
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
				<Providers>{children}</Providers>
				<Scripts />
			</body>
		</html>
	);
}
