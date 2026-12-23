// Answers someone has typed and not sent, kept so a reload doesn't lose them. Only
// for this tab, since they can be personal: closing it or signing out forgets them.
const PREFIX = "tsenta-kept:";
const OWNER = "owner";

export function readKept<T>(key: string): T | null {
	try {
		const text = window.sessionStorage.getItem(PREFIX + key);
		return text === null ? null : (JSON.parse(text) as T);
	} catch {
		return null;
	}
}

/** Null forgets it. */
export function keep(key: string, value: unknown) {
	try {
		if (value === null) window.sessionStorage.removeItem(PREFIX + key);
		else window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
	} catch {
		// Storage can be unavailable: the answers then last until a reload.
	}
}

/** Whose answers these are. Another person's are forgotten before they are read. */
export function keepFor(person: string) {
	if (readKept<string>(OWNER) === person) return;
	forgetKept();
	keep(OWNER, person);
}

export function forgetKept() {
	try {
		for (const key of Object.keys(window.sessionStorage)) {
			if (key.startsWith(PREFIX)) window.sessionStorage.removeItem(key);
		}
	} catch {
		// Nothing was kept either.
	}
}
