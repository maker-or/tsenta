import { type ReactNode, useState } from "react";
import { ChatText } from "@/components/chat-row";
import { Button } from "@/components/ui/button";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { openTsenta } from "@/lib/tsenta-site";
import { cn } from "@/lib/utils";

/** "a, b and c" */
const listOf = (items: string[]) =>
	new Intl.ListFormat("en", { type: "conjunction" }).format(items);

/** Something Mochi can't fill in: what it is, how to add it, and the way back. */
export function AddOnTsenta({
	items,
	place,
	onAdded,
	stillMissing = false,
	children,
}: {
	items: string[];
	/** Where on Tsenta it goes, as in "Open your profile". */
	place: string;
	/** Looks again. False when it couldn’t, so nothing is known. */
	onAdded: () => unknown;
	/** They said they had added it before, and it still wasn’t there. */
	stillMissing?: boolean;
	/** The way out. */
	children?: ReactNode;
}) {
	const { size } = useSizeContext();
	const [checking, setChecking] = useState(false);
	const [looked, setLooked] = useState(stillMissing);
	const needed = listOf(items);
	return (
		<div className="flex flex-col items-start gap-3">
			<ChatText from="mochi">
				{looked && !checking
					? "I still can’t see it. Check that it’s saved on Tsenta, then try again."
					: `Tsenta needs ${items.length === 1 ? "one thing" : "a few things"} I can’t add for you: ${needed}.`}
			</ChatText>
			<ol
				className={cn(
					typeClass("body", size),
					"flex list-decimal flex-col gap-1.5 pl-5 text-muted-foreground",
				)}
			>
				<li>Open Tsenta and sign in with the email you use here.</li>
				<li>
					Open {place} and add: {needed}.
				</li>
				<li>Save it, then come back and press I’ve added it.</li>
			</ol>
			<div className="flex flex-wrap items-center gap-2">
				<Button size="compact" onClick={() => openTsenta("dashboard")}>
					Open Tsenta
				</Button>
				<Button
					variant="secondary"
					size="compact"
					loading={checking}
					disabled={checking}
					onClick={async () => {
						setChecking(true);
						try {
							setLooked((await onAdded()) !== false);
						} finally {
							setChecking(false);
						}
					}}
				>
					I’ve added it
				</Button>
			</div>
			{/* The way out, on a line of its own. Its words line up with the text above. */}
			{children && <div className="-mt-1 -ml-3 flex">{children}</div>}
		</div>
	);
}

/** The same, for someone who has no resume on Tsenta: nothing works without one. */
export function AddResume(props: {
	onAdded: () => unknown;
	stillMissing?: boolean;
}) {
	return (
		<AddOnTsenta items={["your resume"]} place="your profile" {...props} />
	);
}
