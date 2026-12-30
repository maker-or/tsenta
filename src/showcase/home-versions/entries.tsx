import type { ReactNode } from "react";
import { defineEntry } from "@/showcase/entry";
import { HomeData, HomeShell } from "@/showcase/home-versions/shell";
import { VersionA } from "@/showcase/home-versions/version-a";
import { VersionC } from "@/showcase/home-versions/version-c";

const version = (
	id: string,
	name: string,
	Demo: () => ReactNode,
	[width, height] = [1280, 860],
) =>
	defineEntry<{ state: "usual" }>({
		id,
		name,
		widths: { desktop: width, phone: 390 },
		heights: { desktop: height, phone: 780 },
		// Only one look each, so there is nothing to choose, and no panel.
		topics: [],
		start: { state: "usual" },
		Demo,
	});

/** Other designs for the home screen. None of them is in the app. */
export const homeVersionA = version("home-a", "Home, Version A", () => (
	<HomeShell>
		<VersionA />
	</HomeShell>
));
/** It has its own sidebar, and is only for a desktop. */
export const homeVersionC = version(
	"home-c",
	"Home, Version C",
	() => (
		<HomeData>
			<VersionC />
		</HomeData>
	),
	[1440, 900],
);
