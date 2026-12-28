import { type Infer, v } from "convex/values";

/** Never more nudges than this in one day. */
export const MAX_NUDGES = 3;
/** Mail older than this isn't brought up again: they may have dealt with it, and we
 * can't see that. An interview may come from older mail, if it is this close. */
export const RECENT_DAYS = 3;
export const QUIET_DAYS = 10;
/** After this long, asking for a referral to the same opening is too late. */
export const TOO_LATE_DAYS = 60;

export const prepareKind = v.union(
	v.literal("interview"),
	v.literal("assessment"),
	v.literal("offer"),
	v.literal("reply"),
	v.literal("reminder"),
);

/** The four parts of a brief. Each one that is empty is left out. */
export const briefPart = v.union(
	v.literal("prepare"),
	v.literal("search"),
	v.literal("quiet"),
	v.literal("reading"),
);
export type BriefPart = Infer<typeof briefPart>;

export const briefContent = v.object({
	/** What to get ready for, from mail that employers sent. */
	prepare: v.array(
		v.object({
			kind: prepareKind,
			company: v.string(),
			messageId: v.string(),
			/** The date and time in the employer's own words. */
			when: v.optional(v.string()),
			tip: v.string(),
		}),
	),
	/** Where to look today, and how the roles they want compare. */
	search: v.optional(
		v.object({
			focus: v.string(),
			tip: v.string(),
			roles: v.array(v.object({ name: v.string(), count: v.number() })),
			/** Some counts stopped before the end. */
			partial: v.boolean(),
		}),
	),
	/** Applications nobody has answered. */
	quiet: v.array(
		v.object({
			company: v.string(),
			role: v.string(),
			days: v.number(),
			applicationId: v.optional(v.string()),
		}),
	),
	/** Where their field is heading. */
	reading: v.array(
		v.object({
			title: v.string(),
			source: v.string(),
			url: v.string(),
			published: v.string(),
			reason: v.string(),
			image: v.optional(v.string()),
		}),
	),
	/** What didn't load, so the brief never says there is nothing there. */
	unchecked: v.array(briefPart),
});
export type BriefContent = Infer<typeof briefContent>;

export function localTime(now: number, zone: string) {
	const clock = new Intl.DateTimeFormat("en-US", {
		timeZone: zone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	});
	const parts = Object.fromEntries(
		clock.formatToParts(now).map(({ type, value }) => [type, value]),
	);
	return {
		day: [parts.year, parts.month, parts.day].join("-"),
		minutes: Number(parts.hour) * 60 + Number(parts.minute),
	};
}

/** "Monday, December 28, 2026 at 8:00 AM", for a model to read. */
export const spokenTime = (now: number, zone: string) =>
	new Intl.DateTimeFormat("en-US", {
		timeZone: zone,
		dateStyle: "full",
		timeStyle: "short",
	}).format(now);

export const BRIEF_MINUTES = 8 * 60;

/** The next 8 AM there. Worked out again each day, since clocks change. */
export function nextMorning(now: number, zone: string) {
	const minute = 60_000;
	const today = localTime(now, zone);
	const tomorrow = today.minutes >= BRIEF_MINUTES ? 24 * 60 : 0;
	let target =
		now - (now % minute) + (BRIEF_MINUTES - today.minutes + tomorrow) * minute;
	for (let i = 0; i < 3; i++) {
		const error = BRIEF_MINUTES - localTime(target, zone).minutes;
		if (!error) break;
		target += error * minute;
	}
	return target;
}
