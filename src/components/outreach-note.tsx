import { useState } from "react";
import { MessageActions } from "@/components/message-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { LinkedInIcon } from "@/lib/icons-keyline";

/** What `save_note` put in the chat, with who it is for from `find_contacts`. */
export type OutreachNote = {
	contactId: string;
	fullName: string;
	companyName: string | null;
	channel: "email" | "linkedin";
	to: string | null;
	subject: string | null;
	message: string;
	linkedinUrl: string | null;
	title?: string | null;
	connectionReason?: string | null;
};

/** A note Mochi wrote. The person sends it: neither we nor Tsenta can. */
export function OutreachCard({ note }: { note: OutreachNote }) {
	const icons = useIcons();
	const [pasteIt, setPasteIt] = useState(false);
	const isEmail = note.channel === "email";
	const role = [note.title, note.companyName].filter(Boolean).join(", ");
	const mail =
		isEmail && note.to
			? `mailto:${encodeURIComponent(note.to)}?subject=${encodeURIComponent(note.subject ?? "")}&body=${encodeURIComponent(note.message)}`
			: null;
	return (
		<Card className="w-full">
			<CardContent className="flex flex-col gap-4">
				<div className="text-[14px] leading-5">
					<p style={{ fontVariationSettings: fontWeights.semibold }}>
						{note.fullName}
					</p>
					{role && <p className="text-muted-foreground">{role}</p>}
					{note.connectionReason && (
						<p className="text-muted-foreground">{note.connectionReason}</p>
					)}
				</div>
				<div className="text-[16px] leading-6">
					{note.subject && (
						<p
							className="mb-2"
							style={{ fontVariationSettings: fontWeights.semibold }}
						>
							{note.subject}
						</p>
					)}
					<p className="whitespace-pre-line text-pretty">{note.message}</p>
				</div>
			</CardContent>
			<CardFooter className="flex flex-wrap items-center gap-2">
				{mail && (
					<Button asChild leadingIcon={icons.mail}>
						<a href={mail}>Open in email</a>
					</Button>
				)}
				{!isEmail && note.linkedinUrl && (
					<Button
						leadingIcon={LinkedInIcon}
						onClick={() => {
							// LinkedIn can't be handed the words, so they are copied first.
							navigator.clipboard.writeText(note.message).then(
								() => setPasteIt(true),
								() => {},
							);
							window.open(
								note.linkedinUrl ?? "",
								"_blank",
								"noopener,noreferrer",
							);
						}}
					>
						Open in LinkedIn
					</Button>
				)}
				<MessageActions text={note.message} />
				<output className="basis-full text-[14px] text-muted-foreground">
					{pasteIt
						? "Copied. Paste it when you connect."
						: isEmail
							? "Nothing is sent until you send it."
							: "We copy the note. You paste it and send it."}
				</output>
			</CardFooter>
		</Card>
	);
}
