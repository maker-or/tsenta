// What Mochi can say first in a new chat. Placeholders until it is written for
// the person. Shared with the agent's server, which records the one that was
// shown, so that a "yes" to it makes sense. `name` is "" or " Sam".
export const MOCHI_GREETINGS = {
	jobs: (name: string) =>
		`Hi${name}, good to see you! Want me to find a few jobs that fit you? I can also check on your applications, or tell you if a posting is worth your time.`,
	applications: (name: string) =>
		`Hey${name}, I’m here. Shall we see how your applications are doing, or go looking for something new?`,
	next: (name: string) =>
		`Hi${name}, take a seat. What would you love to do next? Tell me a little about it and I’ll go looking.`,
};

export type GreetingId = keyof typeof MOCHI_GREETINGS;

export function isGreetingId(value: unknown): value is GreetingId {
	return typeof value === "string" && Object.hasOwn(MOCHI_GREETINGS, value);
}

export function pickGreeting(): GreetingId {
	const ids = Object.keys(MOCHI_GREETINGS) as GreetingId[];
	return ids[Math.floor(Math.random() * ids.length)];
}

/** What the model is told when the greeting also offered an application to finish. */
export const WAITING_NOTE =
	"You also have an application waiting for you. Press Continue here to pick it up, or find it under Your applications on the dashboard.";
