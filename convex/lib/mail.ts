// Mail in the person's Tsenta inbox, as real replies have it.
import { unexpected } from "./jobs";
import { asRecord, asRecords, asString } from "./parse";

type Raw = Record<string, unknown>;

export function parseMail(raw: Raw) {
	const id = asString(raw.id) ?? asString(raw.messageId);
	const category = asString(raw.category);
	// Codes and sign-in links are never for us, or for a model, to read.
	if (!id || !category || category === "VERIFICATION") return null;
	// What they wrote themselves is not news.
	if (raw.direction === "OUTBOUND") return null;
	return {
		id,
		category,
		from: asString(raw.fromName) ?? asString(raw.from) ?? "Unknown sender",
		/** The application Tsenta linked it to, when it could tell. */
		company: asString(asRecord(raw.application)?.companyName),
		subject: asString(raw.subject) ?? "",
		snippet: asString(raw.snippet) ?? "",
		receivedAt: asString(raw.receivedAt),
		needsReply: raw.needsReply === true,
	};
}
export type Mail = NonNullable<ReturnType<typeof parseMail>>;

export function parseMailList(result: Raw): Mail[] {
	if (!Array.isArray(result.messages)) {
		throw unexpected("list-inbox-messages", result);
	}
	return asRecords(result.messages)
		.map(parseMail)
		.filter((mail) => mail !== null);
}

/**
 * Whether a company got back to them, in mail found by searching for its name. A
 * receipt or a reminder isn't an answer, and neither is another company's mail that
 * happens to have the same words in it.
 */
export function hasAnswer(found: Mail[], company: string) {
	return found.some(
		(mail) =>
			ANSWERS.includes(mail.category) &&
			(!mail.company || mail.company.toLowerCase() === company.toLowerCase()),
	);
}
const ANSWERS = [
	"INTERVIEW",
	"OFFER",
	"REJECTION",
	"ASSESSMENT",
	"RECRUITER_MESSAGE",
];

/** Still waiting to hear back, whichever way the board has it. */
export const WAITING = ["APPLIED", "GHOSTED"];
