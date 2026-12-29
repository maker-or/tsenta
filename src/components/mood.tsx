import { usePostHog } from "@posthog/react";
import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Mood, MoodModel } from "@/lib/mood/model";
import { type MoodWatch, watchMood } from "@/lib/mood/watch";

const WatchContext = createContext<MoodWatch | null>(null);
const MoodContext = createContext<Mood | null>(null);

/** Reads whether someone is stuck, and sends PostHog samples to train the next model on.
 * Nothing on screen uses it yet. Only for someone who is signed in. */
export function MoodProvider({
	page,
	children,
}: {
	/** The page's path, without what is after `?`. */
	page: string;
	children: ReactNode;
}) {
	const [watch, setWatch] = useState<MoodWatch | null>(null);
	const [mood, setMood] = useState<Mood | null>(null);
	const posthog = usePostHog();

	useEffect(() => {
		let watching: MoodWatch | null = null;
		let gone = false;
		// On its own, so the page doesn't wait for it. Without it the app works the same.
		import("@/lib/mood/model.json")
			.then(({ default: model }) => {
				if (gone) return;
				watching = watchMood(model as MoodModel, setMood, (sample) =>
					posthog.capture("mood_sample", {
						...sample,
						// Opens the recording a little before this moment.
						recording: posthog.get_session_replay_url({
							withTimestamp: true,
							timestampLookBack: 15,
						}),
					}),
				);
				if (import.meta.env.DEV) Object.assign(window, { mood: watching.peek });
				setWatch(watching);
			})
			.catch(() => {});
		return () => {
			gone = true;
			watching?.stop();
		};
	}, [posthog]);

	useEffect(() => watch?.page(page), [watch, page]);

	return (
		<WatchContext.Provider value={watch}>
			<MoodContext.Provider value={mood}>{children}</MoodContext.Provider>
		</WatchContext.Provider>
	);
}

/** Null when they seem fine, or when it can't tell. */
export const useMood = () => useContext(MoodContext);

/** Says what they are doing, so a mood has a place. Does nothing without a provider. */
export function useMoodTask(
	task: string,
	{
		id,
		step,
		theirs,
		failed,
		over,
	}: {
		/** Which one: another one isn't a step further. */
		id: string;
		/** Our own word for it, never anything they wrote. */
		step: string;
		/** It waits for them. Moving on from there means they got further. */
		theirs: boolean;
		/** It went wrong, which isn't a step further. */
		failed: boolean;
		/** Nothing is under way, or they dropped it. */
		over: boolean;
	},
) {
	const watch = useContext(WatchContext);
	const last = useRef<{ id: string; step: string; theirs: boolean } | null>(
		null,
	);
	useEffect(() => {
		const before = last.current;
		last.current = { id, step, theirs };
		const moved = before?.id === id && before.step !== step;
		if (moved && before.theirs && !failed && !over) watch?.progress();
		watch?.task(over ? null : task, over ? null : step);
	}, [watch, task, id, step, theirs, failed, over]);
	useEffect(() => () => watch?.task(null, null), [watch]);
}
