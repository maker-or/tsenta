import { getRouteApi } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { Canvas } from "@/showcase/canvas";
import { defineEntry, EntryFrame } from "@/showcase/entry";
import { Screen, useSharedTheme } from "@/showcase/screen";
import { V2Shell } from "@/v2/shell";
import { VersionA } from "@/v2/version-a";
import { VersionB } from "@/v2/version-b";

const page = getRouteApi("/v2");

const version = (id: string, name: string, Version: ComponentType) =>
	defineEntry<{ state: "usual" }>({
		id,
		name,
		widths: { desktop: 1280, phone: 390 },
		heights: { desktop: 860, phone: 780 },
		// Only one look each, so there is nothing to choose.
		topics: [],
		start: { state: "usual" },
		Demo: () => (
			<V2Shell>
				<Version />
			</V2Shell>
		),
	});
const VERSIONS = [
	version("a", "Version A", VersionA),
	version("b", "Version B", VersionB),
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
		<Canvas focused={focused?.id ?? null} onFocus={focus} panel={0}>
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
