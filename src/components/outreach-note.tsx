import { usePostHog } from "@posthog/react";
import { useContext, useState } from "react";
import { MailCard } from "@/components/mail-card";
import { MessageActions } from "@/components/message-actions";
import { SessionContext } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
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

const HINT = "basis-full text-[14px] text-muted-foreground";

/** A note Mochi wrote. The person sends it: neither we nor Tsenta can. */
export function OutreachCard({ note }: { note: OutreachNote }) {
	return note.channel === "email" ? (
		<Email note={note} />
	) : (
		<LinkedInNote note={note} />
	);
}

function Email({ note: { to, subject, message } }: { note: OutreachNote }) {
	const icons = useIcons();
	const posthog = usePostHog();
	// The components page has no token.
	const token = useContext(SessionContext)?.token;
	return (
		<MailCard to={to} subject={subject ?? ""} text={message}>
			{to && (
				<Button asChild leadingIcon={icons.mail}>
					<a
						href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject ?? "")}&body=${encodeURIComponent(message)}`}
						onClick={() => {
							if (token) {
								posthog.capture("outreach_note_opened", {
									channel: "email",
								});
							}
						}}
					>
						Open in email
					</a>
				</Button>
			)}
			<p className={HINT}>Nothing is sent until you send it.</p>
		</MailCard>
	);
}

/** A message to someone, not a mail: who they are, then the note in a bubble. */
function LinkedInNote({
	note: { fullName, title, companyName, message, linkedinUrl },
}: {
	note: OutreachNote;
}) {
	const [pasteIt, setPasteIt] = useState(false);
	const posthog = usePostHog();
	const token = useContext(SessionContext)?.token;
	const names = fullName.trim().split(/\s+/);
	const initials = [names[0], names.length > 1 ? names.at(-1) : ""]
		.map((name) => name?.[0] ?? "")
		.join("");
	const role = [title, companyName].filter(Boolean).join(", ");
	return (
		<Card className="w-full rounded-2xl border border-border">
			<CardHeader className="flex items-center gap-3">
				<span
					aria-hidden="true"
					className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-[14px] text-muted-foreground ring-1 ring-border"
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{initials}
				</span>
				<div className="min-w-0 flex-1">
					<CardTitle>{fullName}</CardTitle>
					{role && <CardDescription>{role}</CardDescription>}
				</div>
				<div className="shrink-0">
					<MessageActions text={message} />
				</div>
			</CardHeader>
			<CardContent>
				<p className="w-fit whitespace-pre-line text-pretty rounded-2xl rounded-tl-md bg-hover px-4 py-3 text-[15px] leading-6">
					{message}
				</p>
			</CardContent>
			<CardFooter className="flex flex-wrap items-center gap-2">
				{linkedinUrl && (
					<Button
						leadingIcon={LinkedInIcon}
						onClick={() => {
							// LinkedIn can't be handed the words, so they are copied first.
							navigator.clipboard.writeText(message).then(
								() => setPasteIt(true),
								() => {},
							);
							if (token) {
								posthog.capture("outreach_note_opened", {
									channel: "linkedin",
								});
							}
							window.open(linkedinUrl, "_blank", "noopener,noreferrer");
						}}
					>
						Open in LinkedIn
					</Button>
				)}
				<output className={HINT}>
					{pasteIt
						? "Copied. Paste it when you connect."
						: "We copy the note. You paste it and send it."}
				</output>
			</CardFooter>
		</Card>
	);
}
