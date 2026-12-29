// Turns what the pointer, wheel and keys did into the 33 numbers the model reads.
// The model was trained on exactly these, in this order: a change here needs a new
// model.json, or the readings are wrong without any error.

export type Signal = { t: number } & (
	| { k: "move"; x: number; y: number; el: number | null }
	| { k: "down"; x: number; y: number; el: number | null; dis: boolean }
	| { k: "scroll"; dy: number }
	/** Only whether it was backspace, never which key. */
	| { k: "key"; back: boolean }
	| { k: "nav"; to: string }
	| { k: "invalid" }
	| { k: "progress" }
);
type Move = Extract<Signal, { k: "move" }>;
type Down = Extract<Signal, { k: "down" }>;
type Logged = Exclude<Signal, Move> | { t: number; k: "enter"; el: number };

export const FEATURES = [
	// The pointer, last 8 seconds
	"path", "moving", "speed", "speed_peak", "speed_vs_usual", "straightness", "turns",
	"reversals", "fast_reversals", "spin", "pauses", "idle_now", "roam",
	// Hovering and pressing, last 8 seconds
	"controls_hovered", "hover_returns", "hover_no_press", "presses", "press_burst",
	"burst_same_control", "presses_on_nothing", "presses_disabled",
	// Scrolling, typing and forms, last 8 seconds
	"scroll", "scroll_flips", "keys", "backspace_share", "invalid",
	// The last 30 or 60 seconds
	"navs_30", "nav_repeats_60", "scroll_flips_30", "hover_returns_30", "invalid_30",
	"presses_disabled_30", "since_progress",
] as const;
type Feature = (typeof FEATURES)[number];

/** What was going on at one moment: enough to work the numbers out again, or new ones. */
export type Saved = {
	/** Time, x, y and the control under it, short because there are hundreds. */
	moves: [number, number, number, number | null][];
	log: Logged[];
	usual: number | null;
	start: number | null;
	lastProgress: number;
	lastAt: number;
};

export class Signals {
	private moves: Move[] = [];
	private log: Logged[] = [];
	private hover: number | null = null;
	/** This person's usual pointer speed. */
	private usual: number | null = null;
	private start: number | null = null;
	private lastProgress = 0;
	lastAt = 0;

	push(signal: Signal) {
		if (this.start === null) this.start = this.lastProgress = signal.t;
		this.lastAt = signal.t;
		if (signal.k !== "move") {
			this.log.push(signal);
			if (signal.k === "progress") this.lastProgress = signal.t;
			return;
		}
		this.moves.push(signal);
		if (signal.el === this.hover) return;
		this.hover = signal.el;
		if (signal.el !== null) this.log.push({ t: signal.t, k: "enter", el: signal.el });
	}

	/** Take this before `read`, which changes the usual speed. Times become how long before
	 * `now`, below zero, and keys only roughly when: their rhythm is nobody's business. */
	save(now: number): Saved {
		// Whole milliseconds would change the speed of a fast mouse.
		const ago = (t: number) => +(t - now).toFixed(3);
		const { usual, start } = this;
		return {
			moves: this.moves.filter(({ t }) => t >= now - 8000).map(({ t, x, y, el }) => [ago(t), x, y, el]),
			log: this.log
				.filter(({ t }) => t >= now - 60000)
				.map((one) => ({ ...one, t: one.k === "key" ? Math.floor(ago(one.t) / 1000) * 1000 : ago(one.t) })),
			usual,
			start: start === null ? null : ago(start),
			lastProgress: ago(this.lastProgress),
			lastAt: ago(this.lastAt),
		};
	}

	/** Only to work a saved moment's numbers out again, with `read(0)`. It can't go on from there. */
	static from(saved: Saved) {
		return Object.assign(new Signals(), structuredClone(saved), {
			moves: saved.moves.map(([t, x, y, el]): Move => ({ t, k: "move", x, y, el })),
		});
	}

	/** Call once a second: the usual speed is learned a little on each call. */
	read(now: number): number[] {
		const firstMove = this.moves.findIndex((move) => move.t >= now - 8000);
		this.moves = firstMove < 0 ? [] : this.moves.slice(firstMove);
		const firstLog = this.log.findIndex((one) => one.t >= now - 60000);
		this.log = firstLog < 0 ? [] : this.log.slice(firstLog);
		const f = Object.fromEntries(FEATURES.map((name) => [name, 0])) as Record<Feature, number>;
		this.readPointer(f);
		this.readLog(f, now);
		f.idle_now = Math.min(8000, now - this.lastAt) / 1000;
		f.since_progress = this.start === null ? 0 : Math.min(60, (now - this.lastProgress) / 1000);
		return FEATURES.map((name) => +f[name].toFixed(4));
	}

	private readPointer(f: Record<Feature, number>) {
		let last: Move | null = null;
		let from = { x: 0, y: 0, length: 0 };
		let heading: number | null = null;
		let [spin, spinMin, spinMax] = [0, 0, 0];
		let [movingMs, walked, direct] = [0, 0, 0];
		let lastFlip = Number.NEGATIVE_INFINITY;
		const speeds: number[] = [];
		const endStretch = () => {
			if (!last || from.length <= 30) return;
			walked += from.length;
			direct += Math.hypot(last.x - from.x, last.y - from.y);
		};
		for (const move of this.moves) {
			const dt: number = last ? move.t - last.t : Number.POSITIVE_INFINITY;
			if (!last || dt > 250) {
				if (last && dt > 400) f.pauses++;
				endStretch();
				last = move;
				from = { x: move.x, y: move.y, length: 0 };
				heading = null;
				continue;
			}
			const dx = move.x - last.x;
			const dy = move.y - last.y;
			const distance = Math.hypot(dx, dy);
			// A hand is never quite still.
			if (distance < 6) continue;
			f.path += distance;
			movingMs += dt;
			speeds.push(distance / Math.max(dt, 1));
			from.length += distance;
			const next = Math.atan2(dy, dx);
			if (heading !== null) {
				let turn = next - heading;
				turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
				if (Math.abs(turn) > 2.2) {
					f.reversals++;
					if (move.t - lastFlip < 350) f.fast_reversals++;
					lastFlip = move.t;
				} else {
					if (Math.abs(turn) > 0.7) f.turns++;
					spin += turn;
					spinMin = Math.min(spinMin, spin);
					spinMax = Math.max(spinMax, spin);
				}
			}
			heading = next;
			last = move;
		}
		endStretch();
		speeds.sort((a, b) => a - b);
		const speedAt = (share: number) =>
			speeds.length ? speeds[Math.min(speeds.length - 1, Math.floor(share * speeds.length))] : 0;
		f.moving = movingMs / 8000;
		f.speed = speedAt(0.5);
		f.speed_peak = speedAt(0.95);
		f.speed_vs_usual = this.usual && f.speed ? f.speed / this.usual : 1;
		if (speeds.length > 8) {
			this.usual = this.usual ? this.usual * (f.speed / this.usual) ** 0.02 : f.speed;
		}
		f.straightness = walked ? direct / walked : 1;
		f.spin = (spinMax - spinMin) / (2 * Math.PI);
		if (this.moves.length) {
			const xs = this.moves.map((move) => move.x);
			const ys = this.moves.map((move) => move.y);
			f.roam = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
		}
	}

	private readLog(f: Record<Feature, number>, now: number) {
		const hovered = new Set<number>();
		const hovered30 = new Set<number>();
		const pages = new Set<string>();
		const downs: Down[] = [];
		let [way, way30, back] = [0, 0, 0];
		for (const one of this.log) {
			const near = now - one.t <= 8000;
			const mid = now - one.t <= 30000;
			switch (one.k) {
				case "enter":
					if (near) {
						if (hovered.has(one.el)) f.hover_returns++;
						else f.controls_hovered++;
						hovered.add(one.el);
					}
					if (mid) {
						if (hovered30.has(one.el)) f.hover_returns_30++;
						hovered30.add(one.el);
					}
					break;
				case "down":
					if (mid && one.dis) f.presses_disabled_30++;
					if (near) {
						downs.push(one);
						f.presses++;
						if (one.el === null) f.presses_on_nothing++;
						if (one.dis) f.presses_disabled++;
					}
					break;
				case "scroll": {
					const sign = Math.sign(one.dy);
					if (near) {
						f.scroll += Math.abs(one.dy);
						if (way && sign && sign !== way) f.scroll_flips++;
						if (sign) way = sign;
					}
					if (mid) {
						if (way30 && sign && sign !== way30) f.scroll_flips_30++;
						if (sign) way30 = sign;
					}
					break;
				}
				case "key":
					if (near) {
						f.keys++;
						if (one.back) back++;
					}
					break;
				case "invalid":
					if (near) f.invalid++;
					if (mid) f.invalid_30++;
					break;
				case "nav":
					if (mid) f.navs_30++;
					if (pages.has(one.to)) f.nav_repeats_60++;
					pages.add(one.to);
					break;
			}
		}
		// The most presses within 1.5 seconds and 30 pixels of one of them.
		downs.forEach((first, index) => {
			const burst = downs
				.slice(index)
				.filter((down) => down.t - first.t < 1500 && Math.hypot(down.x - first.x, down.y - first.y) < 30);
			if (burst.length <= f.press_burst) return;
			f.press_burst = burst.length;
			const same = burst.filter((down) => down.el === first.el).length;
			f.burst_same_control = same > 2 && first.el !== null && !first.dis ? 1 : 0;
		});
		f.hover_no_press = Math.max(0, f.controls_hovered + f.hover_returns - f.presses);
		f.backspace_share = f.keys ? back / f.keys : 0;
	}
}
