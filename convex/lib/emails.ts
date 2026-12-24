// Work emails for the people a search found, so choosing someone needs no second wait.
// Tsenta has no request that returns both. In the one real check, the email after a
// search used no extra lookup, though Tsenta's description says each can use one. So
// this goes by what is left of the day: it stops at the first email that used one up.

type Person = {
	contactId: string;
	linkedinUrl: string | null;
	emailStatus: string | null;
};
type Looked<P> = {
	outcome: string | null;
	contact: P | null;
	lookupsLeftToday: number | null;
};

/** One can take 45 seconds, and the person is waiting for the cards. */
const NO_NEW_AFTER_MS = 15_000;
const ANSWERED = ["verified", "already_verified", "unavailable"];

export async function withEmails<P extends Person>(
	people: P[],
	leftToday: number | null,
	/** How many of them show as cards. */
	shown: number,
	lookUp: (contactId: string) => Promise<Looked<P>>,
) {
	const contacts = [...people];
	let left = leftToday;
	const started = Date.now();
	for (const [index, person] of contacts.slice(0, shown).entries()) {
		if (person.emailStatus !== "not_checked" || !person.linkedinUrl) continue;
		if (!left || Date.now() - started > NO_NEW_AFTER_MS) break;
		const looked = await lookUp(person.contactId).catch(() => null);
		if (!looked?.contact || !ANSWERED.includes(looked.outcome ?? "")) break;
		contacts[index] = {
			...person,
			emailStatus: looked.contact.emailStatus,
			...("email" in looked.contact && { email: looked.contact.email }),
		};
		const now = looked.lookupsLeftToday;
		const wasFree = now !== null && now >= left;
		left = now;
		if (!wasFree) break;
	}
	return { contacts, lookupsLeftToday: left };
}
