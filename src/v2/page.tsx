import { getRouteApi } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Canvas } from "@/showcase/canvas";
import { defineEntry, EntryFrame } from "@/showcase/entry";
import { Screen, useSharedTheme } from "@/showcase/screen";
import { V2Data, V2Shell } from "@/v2/shell";
import { VersionA } from "@/v2/version-a";
import { VersionB } from "@/v2/version-b";
import { VersionC } from "@/v2/version-c";

const page = getRouteApi("/v2");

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
		// Only one look each, so there is nothing to choose.
		topics: [],
		start: { state: "usual" },
		Demo,
	});
const VERSIONS = [
	version("a", "Version A", () => (
		<V2Shell>
			<VersionA />
		</V2Shell>
	)),
	version("b", "Version B", () => (
		<V2Shell>
			<VersionB />
		</V2Shell>
	)),
	// It has its own sidebar, and is only for a desktop.
	version(
		"c",
		"Version C",
		() => (
			<V2Data>
				<VersionC />
			</V2Data>
		),
		[1440, 900],
	),
];

export function V2Page() {
	const { screen } = page.useSearch();
	const entry = VERSIONS.find(({ id }) => id === screen);
	return entry ? <Screen entry={entry} /> : <SideBySide />;
}

function SideBySide() {
	const { show } = page.useSearch();
	const navigate = page.useNavigate();
	const focused = VERSIONS.find(({ id }) => id === show);
	useSharedTheme();
	const focus = (id: string | null) =>
		void navigate({ search: id ? { show: id } : {}, replace: true });
	return (
		<Canvas focused={focused?.id ?? null} onFocus={focus} panel={0} fit={0.85}>
			<div className="flex items-start gap-16 portrait:flex-col">
				{VERSIONS.map((entry) => (
					<EntryFrame
						key={entry.id}
						entry={entry}
						setting={{ values: entry.start, device: "desktop", round: 0 }}
						focused={focused === entry}
						behind={focused !== undefined && focused !== entry}
						onFocus={() => focus(entry.id)}
						onRestart={() => {}}
					/>
				))}
			</div>
		</Canvas>
	);
}
