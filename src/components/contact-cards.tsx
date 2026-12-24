import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardGroup,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { LinkedInIcon } from "@/lib/icons-keyline";
import { cn } from "@/lib/utils";

const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Someone Mochi found, from `find_contacts`. */
export type Contact = {
	contactId: string;
	fullName: string;
	title: string | null;
	kind: string | null;
	connectionReason: string | null;
	reason: string | null;
	linkedinUrl: string | null;
	/** Only when Tsenta could verify it. */
	email?: string | null;
};

const firstNameOf = ({ fullName }: Contact) => fullName.split(" ")[0];

/**
 * Who could refer them, to choose from, with the emails that came along with the
 * search (convex/lib/emails.ts). Mochi looks up a missing one once they choose.
 */
export function ContactCards({
	contacts,
	onPick,
}: {
	contacts: Contact[];
	onPick?: (contact: Contact) => void;
}) {
	return (
		<CardGroup
			border="outlined"
			separated
			fluidHover={false}
			className={cn(
				// Over the group's own fixed number of columns, for phones.
				contacts.length === 2 && "sm:grid-cols-2!",
				contacts.length > 2 && "sm:grid-cols-3!",
			)}
		>
			{contacts.map((contact) => (
				<Card key={contact.contactId}>
					<CardHeader>
						<CardTitle>{contact.fullName}</CardTitle>
						{contact.title && (
							<CardDescription>{contact.title}</CardDescription>
						)}
					</CardHeader>
					<CardContent className="flex-1 text-[14px] leading-5">
						{capitalized(
							contact.connectionReason ?? contact.reason ?? contact.kind ?? " ",
						)}
						{contact.email && (
							<p className="mt-1 text-muted-foreground wrap-anywhere">
								{contact.email.split("@")[0]}
								<wbr />@{contact.email.split("@")[1]}
							</p>
						)}
					</CardContent>
					<CardFooter className="flex items-center gap-1">
						<Button
							size="compact"
							className="max-md:h-9 max-md:px-4"
							variant="secondary"
							disabled={!onPick}
							onClick={() => onPick?.(contact)}
						>
							Write to {firstNameOf(contact)}
						</Button>
						{contact.linkedinUrl && (
							<Tooltip content="LinkedIn" side="bottom">
								<Button
									asChild
									size="icon-compact"
									className="max-md:size-9"
									variant="ghost"
									aria-label={`${contact.fullName} on LinkedIn`}
								>
									<a
										href={contact.linkedinUrl}
										target="_blank"
										rel="noopener noreferrer"
									>
										<LinkedInIcon size={20} className="size-5!" />
									</a>
								</Button>
							</Tooltip>
						)}
					</CardFooter>
				</Card>
			))}
		</CardGroup>
	);
}
