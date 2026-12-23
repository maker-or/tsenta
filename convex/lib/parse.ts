// Tsenta's docs describe tool results in prose, so read every field defensively:
// a missing field becomes null, never a made-up value.
export function asRecord(value: unknown): Record<string, unknown> | null {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
}

export function asString(value: unknown): string | null {
	return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Text, or a number written out. */
export function asText(value: unknown): string | null {
	return typeof value === "number" && Number.isFinite(value)
		? String(value)
		: asString(value);
}

export function asNumber(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function asBoolean(value: unknown): boolean | undefined {
	return typeof value === "boolean" ? value : undefined;
}

export function asRecords(value: unknown): Record<string, unknown>[] {
	return Array.isArray(value)
		? value.map(asRecord).filter((item) => item !== null)
		: [];
}

/** A link from Tsenta or an employer, only if it is a plain web address. */
export function asWebUrl(value: unknown): string | null {
	const text = asString(value);
	return text && /^https?:\/\//i.test(text) ? text : null;
}

/** "FULL_TIME" → "Full time". Leaves text that is already readable alone. */
export function asLabel(value: unknown): string | null {
	const text = asString(value);
	if (!text || !/^[A-Z0-9_]+$/.test(text)) return text;
	const words = text.toLowerCase().replaceAll("_", " ");
	return words[0].toUpperCase() + words.slice(1);
}
