import { Fragment, type ReactNode } from "react";
import { MessageActions } from "@/components/message-actions";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { fontWeights } from "@/lib/font-weight";

/** One line above the message, as in any mail app. */
function Line({
	label,
	children,
	action,
}: {
	label: string;
	children: ReactNode;
	action?: ReactNode;
}) {
	return (
		<div className="flex min-h-12 items-center gap-3 border-border border-b px-4 py-2">
			<dt className="w-14 shrink-0 self-start py-1 text-[14px] text-muted-foreground leading-6">
				{label}
			</dt>
			<dd className="min-w-0 flex-1 py-1 text-[15px] leading-6 wrap-anywhere">
				{children}
			</dd>
			{action && <dd className="shrink-0">{action}</dd>}
		</div>
	);
}

/**
 * Words Mochi wrote for the person to send, laid out like an email: who it is for, what
 * it is about, then the message. Only to read and copy. To change it, they ask Mochi.
 */
export function MailCard({
	to,
	subject,
	text,
	children,
}: {
	/** Only an address, as in any mail app. */
	to: string | null;
	subject: string;
	text: string;
	/** What can be done with it, under the message. */
	children?: ReactNode;
}) {
	const copy = <MessageActions text={text} />;
	return (
		<Card className="not-typeset w-full overflow-hidden rounded-2xl border border-border text-left">
			<dl>
				{to && (
					<Line label="To" action={copy}>
						{/* A long address breaks before its @. */}
						{to.split(/(?=@)/).map((part) => (
							<Fragment key={part}>
								<wbr />
								{part}
							</Fragment>
						))}
					</Line>
				)}
				<Line label="Subject" action={!to && copy}>
					<span style={{ fontVariationSettings: fontWeights.semibold }}>
						{subject}
					</span>
				</Line>
			</dl>
			<CardContent
				className="whitespace-pre-line text-pretty px-4 pt-5 pb-2 text-[15px] leading-6 wrap-anywhere"
				style={{ fontVariationSettings: fontWeights.normal }}
			>
				{text}
			</CardContent>
			{children && (
				<CardFooter className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-border border-t px-4 pt-4">
					{children}
				</CardFooter>
			)}
		</Card>
	);
}

/**
 * A mail in a reply, which Mochi puts in a code block marked `email`, with `To: ` and
 * `Subject: ` lines before the message. It can still be arriving.
 */
export function WrittenMail({ children }: { children: string }) {
	let rest = children.trimStart();
	const lines: { to?: string; subject?: string } = {};
	for (;;) {
		const line = rest.match(/^(to|subject):[ \t]*(.*)(?:\n|$)/i);
		if (!line) break;
		lines[line[1].toLowerCase() as "to" | "subject"] = line[2].trim();
		rest = rest.slice(line[0].length);
	}
	// The start of a line that hasn't said yet which it is.
	const label = rest.toLowerCase();
	if ("to:".startsWith(label) || "subject:".startsWith(label)) rest = "";
	return (
		<MailCard
			to={lines.to?.match(/[^\s<>]+@[^\s<>]+/)?.[0] ?? null}
			subject={lines.subject ?? ""}
			text={rest.trim()}
		/>
	);
}

/** The words of a reply without the marks around its mails, for copying it. */
export const withoutMailMarks = (text: string) =>
	text.replace(/^```email[ \t]*\n([\s\S]*?)\n```[ \t]*$/gm, "$1");
