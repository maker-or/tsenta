import { motion } from "motion/react";
import type { ComponentType, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ApplicationState } from "@/components/use-applications";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";
import { ScreenFrame } from "@/showcase/screen";

/** The state a component is in, and what else can differ in that state. */
export type Values = { state: string } & Record<
	string,
	string | number | boolean
>;
export type Device = "desktop" | "phone";
/** How a component is being looked at. `round` goes up to start it over. */
export type Setting = { values: Values; device: Device; round: number };

/** What something is called, and what it means to someone who has never seen it. */
export type Named = readonly [name: string, means: string];
type Names<K extends string> = Partial<Record<K, Named>>;
/** Only something to know about the state, with nothing to choose. */
type Note = { key: string; note: string };
/** Something that can differ within one state. The first option is the usual one. */
type DetailOf<V> =
	| Note
	| {
			[K in Exclude<
				keyof V & string,
				"state" | "longText"
			>]: V[K] extends boolean
				? { key: K; label: string; means: string }
				: {
						key: K;
						ask: string;
						/** The buttons it is about, by what they say. They end the question. */
						buttons?: string[];
						options: Names<V[K] & string>;
					};
	  }[Exclude<keyof V & string, "state" | "longText">];
export type Detail =
	| Note
	| { key: string; label: string; means: string }
	| {
			key: string;
			ask: string;
			buttons?: string[];
			options: Names<string>;
	  };

type DemoProps<V> = {
	values: V;
	/** Back to how it first appears. */
	restart: () => void;
};

type EntryOf<V extends { state: string }> = {
	id: string;
	name: string;
	/** Every state, by what it is about. One topic is shown as a plain list. */
	topics: { name: string; states: Names<V["state"]> }[];
	start: V;
	/** Only what makes a difference in the state it is in. */
	details?: (values: V) => DetailOf<V>[];
	/**
	 * Whether long text shows in the state it is in. It is one switch for the whole
	 * panel, and sets `longText`. Left out where there is none.
	 */
	longText?: (values: V) => boolean;
	/** As wide as in the app, on a desktop and on a phone. */
	widths: Record<Device, number>;
	/** Only for a whole screen: how tall its window is. */
	heights?: Record<Device, number>;
	Demo: ComponentType<DemoProps<V>>;
};
export type Entry = Omit<EntryOf<Values>, "details" | "longText"> & {
	longText?: (values: Values) => boolean;
	details?: (values: Values) => Detail[];
};

/** One of our own components on the canvas, and the states it can be put in. */
export const defineEntry = <V extends { state: string }>(entry: EntryOf<V>) =>
	entry as unknown as Entry;

/**
 * The values with only what this state uses: the rest goes back to how it starts, so
 * nothing out of sight still has an effect.
 */
export function settle(entry: Entry, values: Values): Values {
	const next: Values = { ...entry.start, state: values.state };
	// Its switch is always in sight.
	if (entry.longText) next.longText = values.longText;
	for (const detail of entry.details?.(values) ?? []) {
		const value = values[detail.key];
		next[detail.key] =
			"options" in detail && !(String(value) in detail.options)
				? Object.keys(detail.options)[0]
				: value;
	}
	return next;
}

/** Only a thinking Mochi, which the other states show too. */
type Stage = Exclude<ApplicationState["stage"], "starting">;

/** Every place a job's application can be, by whose turn it is. */
const AT_WORK: Record<"tailoring" | "filling" | "sending", Named> = {
	tailoring: [
		"Tailoring resume",
		"Tsenta is rewriting your resume to fit this job. You don’t need to do anything.",
	],
	filling: [
		"Filling in the form",
		"Tsenta is filling in the employer’s form with your details.",
	],
	sending: [
		"Sending",
		"You said yes, and Tsenta is sending your application to the employer.",
	],
};
const YOUR_TURN: Record<"none" | "details" | "resume" | "form", Named> = {
	none: ["Not applied yet", "You haven’t pressed Apply on this job."],
	details: [
		"Needs details",
		"Your Tsenta profile is missing something employers ask for, so it can’t start until you add it.",
	],
	resume: [
		"Resume to approve",
		"Your new resume is ready. Nothing goes on until you approve it.",
	],
	form: [
		"Form to check",
		"The form is filled in. Nothing is sent until you check it and say yes.",
	],
};
const FINISHED: Record<
	"sent" | "problem" | "failed" | "skipped" | "other",
	Named
> = {
	sent: ["Sent", "The employer has your application."],
	problem: [
		"Didn’t start",
		"You pressed Apply, but no application was made. The reasons are below.",
	],
	failed: [
		"Not sent",
		"The application was started, but it couldn’t be sent to the employer.",
	],
	skipped: [
		"Skipped",
		"You decided not to go on with this job, so nothing was sent.",
	],
	other: [
		"Continues on Tsenta",
		"Tsenta is at a step this app can’t show, so you carry on over there.",
	],
};
// A new stage is a type error here until it is in one of the three.
({ ...AT_WORK, ...YOUR_TURN, ...FINISHED }) satisfies Record<
	Stage,
	readonly string[]
>;
export type StageState = `at-${Stage}`;

/** The applying topics, without the stages that look like another state there. */
export const applyingTopics = (...without: Stage[]) =>
	[
		{ name: "Applying: Mochi at work", stages: AT_WORK },
		{ name: "Applying: your turn", stages: YOUR_TURN },
		{ name: "Applying: finished", stages: FINISHED },
	].map(({ name, stages }) => ({
		name,
		states: Object.fromEntries(
			Object.entries<Named>(stages)
				.filter(([stage]) => !without.includes(stage as Stage))
				.map(([stage, named]) => [`at-${stage}`, named]),
		) as Partial<Record<StageState, Named>>,
	}));
/** The application's stage, or null for a state that is about something else. */
export const stageOf = (state: string) =>
	state.startsWith("at-") ? (state.slice(3) as Stage) : null;

export function EntryFrame({
	entry,
	setting: { values, device, round },
	focused,
	behind,
	onFocus,
	onRestart,
}: {
	entry: Entry;
	setting: Setting;
	focused: boolean;
	/** Another one is selected, so this one steps back. */
	behind: boolean;
	onFocus: () => void;
	onRestart: () => void;
}) {
	const { Demo } = entry;
	return (
		<motion.section
			data-frame={entry.id}
			initial={false}
			animate={
				behind
					? { opacity: 0.12, filter: "blur(8px)" }
					: {
							opacity: 1,
							filter: "blur(0px)",
							transitionEnd: { filter: "none" },
						}
			}
			transition={spring.slow}
			aria-label={entry.name}
			className="flex shrink-0 cursor-pointer flex-col items-start gap-2"
		>
			<Button
				variant="ghost"
				size="compact"
				// The canvas is darker than the pages the usual gray is made for, and
				// darker still around the selected one.
				className={focused ? "text-white hover:text-white" : "text-foreground"}
				aria-pressed={focused}
				onClick={onFocus}
			>
				{entry.name}
			</Button>
			<div
				data-live={focused || undefined}
				inert={!focused}
				className={cn(
					"box-content! cursor-auto rounded-3xl border border-border bg-surface-1",
					entry.heights ? "overflow-hidden" : "p-6",
					focused && "shadow-surface-8",
				)}
				style={{ width: entry.widths[device] }}
			>
				{entry.heights ? (
					<ScreenFrame
						entry={entry}
						values={values}
						round={round}
						height={entry.heights[device]}
					/>
				) : (
					// A new state is a new start: what was pressed in the last one is gone.
					<Demo
						key={`${round}:${JSON.stringify(values)}`}
						values={values}
						restart={onRestart}
					/>
				)}
			</div>
		</motion.section>
	);
}

/** Where a component is gone in the app, and this page has nothing more to show. */
export function Finished({
	children,
	restart,
}: {
	children: ReactNode;
	restart: () => void;
}) {
	const { size } = useSizeContext();
	return (
		<div className="flex flex-col items-start gap-3">
			<div className={cn(typeClass("body", size), "text-muted-foreground")}>
				{children}
			</div>
			<Button variant="secondary" size="compact" onClick={restart}>
				Start over
			</Button>
		</div>
	);
}
