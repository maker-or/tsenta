import { animate, useMotionValue, useMotionValueEvent } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MochiDrawing } from "@/components/mochi-picture";
import {
	BESIDE_MOCHI,
	HIDDEN_AT,
	SMOKE_BOMB_LASTS,
} from "@/components/smoke-bomb";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useIcons } from "@/lib/icon-context";
import type { MochiAgent } from "@/lib/mochi-agents";
import { defineEntry, type Named } from "@/showcase/entry";

const FPS = 60;
const LAST = Math.round(SMOKE_BOMB_LASTS * FPS);

const CHANGES = {
	interviews: [
		"To interviews",
		"Plain Mochi throws the bomb and comes out in a tie, with a briefcase.",
	],
	connections: ["To referrals", "Interview Mochi comes out as a mail carrier."],
	general: ["Back to jobs", "The mail carrier comes out as plain Mochi."],
} satisfies Record<MochiAgent, Named>;
const BEFORE: Record<MochiAgent, MochiAgent> = {
	interviews: "general",
	connections: "interviews",
	general: "connections",
};

/** The same drawing as in the chat, on a clock that can be moved by hand. */
function Player({ to }: { to: MochiAgent }) {
	const icons = useIcons();
	const time = useMotionValue(0);
	const [frame, setFrame] = useState(0);
	const [playing, setPlaying] = useState(false);
	const run = useRef<ReturnType<typeof animate>>(null);
	useMotionValueEvent(time, "change", (now) => setFrame(Math.round(now * FPS)));
	useEffect(() => () => run.current?.stop(), []);

	function show(next: number) {
		run.current?.stop();
		setPlaying(false);
		time.set(next / FPS);
	}
	function play() {
		const from = frame === LAST ? 0 : frame / FPS;
		time.set(from);
		setPlaying(true);
		run.current = animate(time, LAST / FPS, {
			duration: LAST / FPS - from,
			ease: "linear",
			onComplete: () => setPlaying(false),
		});
	}

	const PlayOrPause = playing ? icons.pause : icons.play;
	return (
		<div className="flex flex-col gap-4">
			<div className="@container -mx-6 flex h-96 items-end justify-center overflow-hidden pb-12">
				{/* As wide as Mochi and the cloud together. */}
				<div className="w-65 @md:w-87">
					<MochiDrawing
						worn={frame / FPS >= HIDDEN_AT ? to : BEFORE[to]}
						changing={frame > 0}
						time={time}
						smokeTo={BESIDE_MOCHI}
						className="w-24 md:w-24 @md:w-32 md:@md:w-32"
					/>
				</div>
			</div>
			<Slider
				size="compact"
				aria-label="Frame"
				min={0}
				max={LAST}
				step={1}
				value={frame}
				showValue={false}
				onChange={(value) => show(value as number)}
			/>
			<Button
				variant="ghost"
				size="icon"
				className="self-center"
				aria-label={playing ? "Pause" : "Play"}
				onClick={playing ? () => show(frame) : play}
			>
				<PlayOrPause size={18} />
			</Button>
		</div>
	);
}

export const smokeBomb = defineEntry<{ state: MochiAgent }>({
	id: "smoke-bomb",
	name: "Smoke bomb, frame by frame",
	topics: [{ name: "Costume change", states: CHANGES }],
	start: { state: "interviews" },
	widths: { desktop: 480, phone: 326 },
	Demo: ({ values: { state } }) => <Player to={state} />,
});
