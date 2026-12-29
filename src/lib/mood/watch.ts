// Watches how someone uses the page and reads, once a second, whether they are stuck.
// It keeps nothing itself: what `onSample` is given is all that can leave the page.
// It never looks at text: only positions, timing, and whether a control is disabled or
// a field was refused.
import { type Mood, type MoodModel, predict, type Reading } from "./model";
import { FEATURES, type Saved, type Signal, Signals } from "./signals";

/** Where in the app it happened, in our own words. */
export type Place = { page: string; task: string | null; step: string | null };
/** One stretch of being stuck. */
export type Episode = Place & { mood: Mood; at: number; seconds: number; score: number };

/** One moment, to check by hand against the recording and train the next model on. */
export type Sample = Place & {
	model: string;
	/** Picked because of the guess, or by chance. Only the ones by chance say how often the
	 * model is wrong, and hold the trouble it missed. */
	why: "flagged" | "chance";
	guess: Mood | "none";
	scores: Record<Mood, number>;
	numbers: number[];
	signals: Saved;
};

const CONTROL =
	"button,a[href],input,textarea,select,[contenteditable=true],[role=button],[role=menuitem],[role=tab],[role=option],[role=radio],[role=checkbox],[role=switch],[role=slider]";
const WRITING = "input,textarea,[contenteditable=true]";
/** Pressing one of these only looks somewhere else. */
const LOOKING = "a[href],[role=tab],[role=menuitem]";

const WARM_UP_MS = 10_000;
/** Without a sign for this long they are away, or reading: nothing to tell. */
const AWAY_MS = 8_000;
/** Seconds in a row before a mood counts, and before it is over. */
const SURE = 2;
const OVER = 4;
/** Pressing the same button again this soon isn't getting further. */
const SAME_PRESS_MS = 10_000;
const KEPT = 50;
/** About one sample by chance for each minute of use. */
const CHANCE = 1 / 60;
/** Flagged ones come at most this often. */
const FLAGGED_GAP_MS = 30_000;

export function watchMood(
	model: MoodModel,
	onMood: (mood: Mood | null) => void,
	onSample: (sample: Sample) => void = () => {},
) {
	if (model.features.join() !== FEATURES.join()) {
		throw new Error("The mood model was trained on other signals than signals.ts gives.");
	}
	let signals = new Signals();
	const episodes: Episode[] = [];
	let place: Place = { page: "", task: null, step: null };
	let reading: Reading | null = null;
	let started: number | null = null;
	let lastFlagged = Number.NEGATIVE_INFINITY;
	let current: Episode | null = null;
	let [candidate, streak, calm] = [null as Mood | null, 0, 0];

	const ids = new WeakMap<Element, number>();
	let nextId = 0;
	function idOf(control: Element | null | undefined) {
		if (!control) return null;
		const known = ids.get(control);
		if (known !== undefined) return known;
		ids.set(control, ++nextId);
		return nextId;
	}
	const controlAt = (event: Event) =>
		event.target instanceof Element ? event.target.closest(CONTROL) : null;
	const push = (signal: Signal) => {
		// Until a mouse moves this may be touch, which the model knows nothing about.
		if (started === null && signal.k !== "move") return;
		started ??= signal.t;
		signals.push(signal);
	};

	/** A disabled button hears nothing itself. One that is busy isn't in the way. */
	function disabledAt(x: number, y: number) {
		for (const button of document.querySelectorAll("button:disabled:not([aria-busy=true])")) {
			const box = button.getBoundingClientRect();
			if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
			const top = document.elementFromPoint(x, y);
			if (top && (top.contains(button) || button.contains(top))) return button;
		}
		return null;
	}

	/** They went on by touch or pen: starts over once the mouse moves again. */
	function putMouseDown() {
		started = null;
		signals = new Signals();
	}
	function move(event: PointerEvent) {
		if (event.pointerType !== "mouse") return putMouseDown();
		push({ t: performance.now(), k: "move", x: Math.round(event.clientX), y: Math.round(event.clientY), el: idOf(controlAt(event)) });
	}
	let lastPress: { el: number; at: number } | null = null;
	function down(event: PointerEvent) {
		if (event.pointerType !== "mouse") return putMouseDown();
		if (event.button !== 0) return;
		const t = performance.now();
		const { clientX: x, clientY: y } = event;
		const disabled = disabledAt(x, y);
		const control = disabled ?? controlAt(event);
		const el = idOf(control);
		push({ t, k: "down", x, y, el, dis: disabled !== null });
		if (!control || el === null || disabled || control.matches(`${WRITING},${LOOKING}`)) return;
		if (lastPress?.el !== el || t - lastPress.at > SAME_PRESS_MS) push({ t, k: "progress" });
		lastPress = { el, at: t };
	}
	function wheel(event: WheelEvent) {
		// Some mice count in lines instead of pixels.
		const dy = event.deltaY * (event.deltaMode === 1 ? 33 : 1);
		if (Math.abs(dy) >= 1) push({ t: performance.now(), k: "scroll", dy });
	}
	function key(event: KeyboardEvent) {
		if (!(event.target instanceof Element) || !event.target.closest(WRITING)) return;
		const back = event.key === "Backspace";
		if (back || event.key.length === 1) push({ t: performance.now(), k: "key", back });
	}
	/** A field they finished filling in. */
	const change = () => push({ t: performance.now(), k: "progress" });
	const refused = new MutationObserver((changes) => {
		const now = changes.some(
			({ target, oldValue }) =>
				oldValue !== "true" && target instanceof Element && target.getAttribute("aria-invalid") === "true",
		);
		// However many fields it was, the form was refused once.
		if (now) push({ t: performance.now(), k: "invalid" });
	});

	function settle(next: Reading | null, now: number) {
		const mood = next?.mood ?? null;
		streak = mood && mood === candidate ? streak + 1 : 1;
		candidate = mood;
		calm = mood && mood === current?.mood ? 0 : calm + 1;
		if (current && mood === current.mood && next) {
			current.seconds = Math.round((now - current.at) / 1000);
			current.score = Math.max(current.score, next.scores[mood]);
		}
		if (mood && next && mood !== current?.mood && streak >= SURE) {
			current = { ...place, mood, at: now, seconds: 0, score: next.scores[mood] };
			calm = 0;
			episodes.push(current);
			if (episodes.length > KEPT) episodes.shift();
			onMood(mood);
		} else if (current && calm >= OVER) {
			current = null;
			onMood(null);
		}
	}

	const timer = window.setInterval(() => {
		const now = performance.now();
		const ready = started !== null && now - started >= WARM_UP_MS;
		const here = ready && !document.hidden && now - signals.lastAt < AWAY_MS;
		if (!here) {
			reading = null;
			settle(null, now);
			return;
		}
		const saved = signals.save(now);
		const numbers = signals.read(now);
		reading = predict(model, numbers);
		const before = current;
		settle(reading, now);
		// By chance first, so that a flagged moment can be one of those too.
		const flagged = current !== null && current !== before && now - lastFlagged > FLAGGED_GAP_MS;
		const why = Math.random() < CHANCE ? "chance" : flagged ? "flagged" : null;
		if (!why) return;
		if (flagged) lastFlagged = now;
		const { mood, scores } = reading;
		onSample({ ...place, model: model.version, why, guess: mood ?? "none", scores, numbers, signals: saved });
	}, 1000);

	// Before the app's own handlers, which can take the control off the page.
	const quiet = { capture: true, passive: true };
	document.addEventListener("pointermove", move, quiet);
	document.addEventListener("pointerdown", down, quiet);
	document.addEventListener("wheel", wheel, quiet);
	document.addEventListener("keydown", key, quiet);
	document.addEventListener("change", change, quiet);
	refused.observe(document.body, {
		subtree: true,
		attributeFilter: ["aria-invalid"],
		attributeOldValue: true,
	});

	return {
		/** They opened a page. */
		page(page: string) {
			if (page === place.page) return;
			// The page they arrived on isn't one they went looking for.
			if (place.page) push({ t: performance.now(), k: "nav", to: page });
			place = { ...place, page };
		},
		task(task: string | null, step: string | null) {
			place = { ...place, task, step };
		},
		/** They got a step further. */
		progress: () => push({ t: performance.now(), k: "progress" }),
		/** For looking at while developing. */
		peek: () => ({ reading, place, episodes: [...episodes] }),
		stop() {
			window.clearInterval(timer);
			refused.disconnect();
			document.removeEventListener("pointermove", move, quiet);
			document.removeEventListener("pointerdown", down, quiet);
			document.removeEventListener("wheel", wheel, quiet);
			document.removeEventListener("keydown", key, quiet);
			document.removeEventListener("change", change, quiet);
		},
	};
}
export type MoodWatch = ReturnType<typeof watchMood>;
