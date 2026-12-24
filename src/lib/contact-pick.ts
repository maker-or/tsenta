// What choosing someone to write to sends to Mochi, shared by the browser and the
// agent's channel. Like Apply (apply-press.ts), the message has a second part that isn't
// shown: who it is, since two people can share a name.

const PICK = /^\[Picked contact, id: (.+)\]$/;

type Part = { type: string; text?: string };

export const pickMessage = (contact: {
	contactId: string;
	fullName: string;
}) => [
	{ type: "text" as const, text: `Write to ${contact.fullName}` },
	{ type: "text" as const, text: `[Picked contact, id: ${contact.contactId}]` },
];

/** The person whose button sent this message, or null if it was typed. */
export function pickedContactId(message: unknown): string | null {
	// Typed messages have one part, whatever they say.
	if (!Array.isArray(message) || message.length !== 2) return null;
	const [, last] = message as Part[];
	return (last.type === "text" && PICK.exec(last.text ?? "")?.[1]) || null;
}
