import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import {
	interviewChat,
	referralChat,
	switchingChat,
} from "@/showcase/brief-chats";
import { Canvas } from "@/showcase/canvas";
import { chat } from "@/showcase/chat";
import { type Entry, EntryFrame, type Setting, settle } from "@/showcase/entry";
import { fullPages } from "@/showcase/full-pages";
import { homeVersionA, homeVersionC } from "@/showcase/home-versions/entries";
import { morningBrief } from "@/showcase/morning-brief";
import { questions } from "@/showcase/questions";
import { resumeReview } from "@/showcase/resume-review";
import { Screen, useSharedTheme } from "@/showcase/screen";
import { sidePanel } from "@/showcase/side-panel";
import { smokeBomb } from "@/showcase/smoke-bomb";
import { StatePanel } from "@/showcase/state-panel";
import { topLines } from "@/showcase/top-lines";
import { topMatches } from "@/showcase/top-matches";
import { yourApplications } from "@/showcase/your-applications";

const page = getRouteApi("/components");
/**
 * Where each one sits: columns, from top to bottom. Two in brackets share a row. Together
 * they are about the shape of a window, so all of them show as big as they can.
 */
const HOME = [topLines, topMatches, yourApplications];
const APPLYING = [sidePanel, [questions, resumeReview]];
const SCREENS = [
	chat,
	[interviewChat, referralChat, switchingChat, smokeBomb],
	// The home screen as it is, and other designs for it.
	[morningBrief, homeVersionA, homeVersionC],
	fullPages,
];
const ENTRIES = [HOME, APPLYING, SCREENS].flat(2);

export function ComponentsPage() {
	const { screen } = page.useSearch();
	const entry = ENTRIES.find(({ id }) => id === screen);
	return entry ? <Screen entry={entry} /> : <Everything />;
}

const START = Object.fromEntries(
	ENTRIES.map((entry): [string, Setting] => [
		entry.id,
		{ values: settle(entry, entry.start), device: "desktop", round: 0 },
	]),
);

function Everything() {
	const { show } = page.useSearch();
	const navigate = page.useNavigate();
	const [settings, setSettings] = useState(START);
	const focused = ENTRIES.find(({ id }) => id === show);
	/** Nothing to choose, so no panel: it has the whole window. */
	const plain = focused?.topics.length === 0;
	useSharedTheme();
	const focus = (id: string | null) =>
		void navigate({ search: id ? { show: id } : {}, replace: true });
	const change = (id: string, setting: Setting) =>
		setSettings((all) => ({ ...all, [id]: setting }));
	const frame = (entry: Entry) => {
		const setting = settings[entry.id];
		return (
			<EntryFrame
				key={entry.id}
				entry={entry}
				setting={setting}
				focused={focused === entry}
				behind={focused !== undefined && focused !== entry}
				onFocus={() => focus(entry.id)}
				onRestart={() =>
					change(entry.id, { ...setting, round: setting.round + 1 })
				}
			/>
		);
	};
	const column = (cells: (Entry | Entry[])[]) => (
		<div className="flex shrink-0 flex-col items-start gap-16">
			{cells.map((cell) =>
				Array.isArray(cell) ? (
					<div key={cell[0].id} className="flex items-start gap-16">
						{cell.map(frame)}
					</div>
				) : (
					frame(cell)
				),
			)}
		</div>
	);
	return (
		<>
			<Canvas
				focused={focused?.id ?? null}
				onFocus={focus}
				panel={plain ? 0 : undefined}
				fit={plain ? 0.85 : undefined}
			>
				<div className="flex items-start gap-16">
					{column(HOME)}
					{/* On a tall window the big ones go under each other. */}
					<div className="flex items-start gap-16 portrait:flex-col">
						{column(APPLYING)}
						{column(SCREENS)}
					</div>
				</div>
			</Canvas>
			{focused && !plain && (
				<StatePanel
					key={focused.id}
					entry={focused}
					setting={settings[focused.id]}
					onChange={(setting) => change(focused.id, setting)}
					onClose={() => focus(null)}
				/>
			)}
		</>
	);
}
