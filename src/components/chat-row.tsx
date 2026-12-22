import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import mochi from "@/assets/mochi.svg";
import { MochiThinking } from "@/components/mochi-thinking";
import { PersonFace } from "@/components/person-face";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "@/components/ui/chat-message";
import { cn } from "@/lib/utils";

const PICTURE = "size-11 shrink-0 md:size-13";

/**
 * Mochi, in the same two-tone drawing style as the person's face. As wide as the
 * face but taller, to fit the long body.
 */
export function MochiPicture() {
	return (
		<img
			src={mochi}
			alt=""
			className="aspect-[108/130] w-11 shrink-0 md:w-13"
		/>
	);
}

/**
 * One turn in the conversation: a picture, then what they said. Mochi is on
 * the left, the person on the right with a drawn face, the same for everyone. The
 * side and the picture say who is talking, so the name is only for screen readers.
 */
export function ChatRow({
	from,
	thinking = false,
	children,
}: {
	from: "mochi" | "person";
	/** Mochi is still busy, and nothing else on screen is moving to show it. */
	thinking?: boolean;
	children?: ReactNode;
}) {
	return (
		<div
			className={cn(
				"flex w-full gap-2.5 md:gap-3",
				// The person's face is at the end of the message, where the bubble's
				// dots lead.
				from === "person" ? "flex-row-reverse items-end" : "items-start",
			)}
		>
			{from === "mochi" ? (
				<MochiPicture />
			) : (
				<PersonFace className={cn(PICTURE, "text-[#4169f5]")} />
			)}
			<div
				className={cn(
					"relative flex min-w-0 flex-1 flex-col gap-3",
					// Mochi's first line sits level with the middle of the picture, and
					// stays there while a reply grows.
					from === "mochi" && children && "pt-2.5 md:pt-3.5",
				)}
			>
				<span className="sr-only">{from === "mochi" ? "Mochi" : "You"}</span>
				{children}
				{/* Beside Mochi, or under the words when a reply has begun. */}
				{thinking && <MochiThinking />}
			</div>
		</div>
	);
}

/**
 * For a Button inside a message. Both call themselves "group", so without this
 * pointing at the message would light up every button in it.
 */
export const OWN_HOVER =
	"not-hover:[&>span.absolute]:bg-transparent! not-hover:[&>span.absolute]:shadow-none!";

/** Three lines of a long message, and a button for the rest. */
function Clipped({ children }: { children: ReactNode }) {
	const text = useRef<HTMLDivElement>(null);
	const [long, setLong] = useState(false);
	const [open, setOpen] = useState(false);

	// How many lines it takes depends on the width, so it is measured. Open, there
	// is nothing cut off to measure.
	useLayoutEffect(() => {
		const element = text.current;
		if (!element || open) return;
		const measure = () =>
			setLong(element.scrollHeight > element.clientHeight + 1);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [open]);

	return (
		<>
			<div
				ref={text}
				className={cn(
					!open && "line-clamp-3",
					// A fade shows that there is more.
					long &&
						!open &&
						"[mask-image:linear-gradient(#000_50%,transparent_105%)]",
				)}
			>
				{children}
			</div>
			{long && (
				<Button
					variant="ghost"
					size="compact"
					// Lines the label up with the text's edge.
					className={cn(
						OWN_HOVER,
						"-mb-1.5 -ml-3 mt-1 text-inherit hover:text-inherit",
					)}
					aria-expanded={open}
					onClick={() => setOpen(!open)}
				>
					{open ? "Show less" : "Show more"}
				</Button>
			)}
		</>
	);
}

/** The two dots that trail off the bubble towards the face. */
function BubbleDots() {
	return (
		<>
			<span
				aria-hidden
				className="absolute -right-[9px] -bottom-[2px] size-[22px] rounded-full bg-(--bubble)"
			/>
			<span
				aria-hidden
				className="absolute -right-[20px] -bottom-[9px] size-[11px] rounded-full bg-(--bubble)"
			/>
		</>
	);
}

/**
 * The words in a row. Mochi's are plain text. The person's are in a thought
 * bubble, and clipped so a long message doesn't push the reply away.
 */
export function ChatText({
	from,
	actions,
	children,
}: {
	from: "mochi" | "person";
	/** Buttons under the words. They show on hover, and always on touch. */
	actions?: ReactNode;
	children: ReactNode;
}) {
	const person = from === "person";
	return (
		<ChatMessage
			from={person ? "user" : "assistant"}
			actions={
				actions && (
					// Lines the icons, not their buttons, up with the text.
					<span className={cn("flex", person ? "mr-1" : "-ml-[11px]")}>
						{actions}
					</span>
				)
			}
			className={cn(
				// The buttons' row keeps its height while hidden: part of it goes into
				// the gap between turns, so that doesn't grow.
				actions && "-mb-5",
				// A step up from Fluid's 14px, for plain and Markdown text alike. Titles
				// move with it, so they stay larger than the text.
				"[--fs-subtitle:16px] [--lh-subtitle:24px] [--fs-title:18px] [--lh-title:26px]",
				person
					? [
							// Leaves room for the dots.
							"mr-4 max-w-[85%]",
							// The face's two blues, on the light and the dark page alike. The
							// text is a little deeper than the face's lines (#4169f5), which
							// are too light to read on the pale one.
							"[--bubble:#dbe6ff] [&>:first-child]:text-[#3156e0]",
							"[&>:first-child]:relative [&>:first-child]:rounded-[26px] [&>:first-child]:bg-(--bubble) [&>:first-child]:px-5 [&>:first-child]:py-3.5",
						]
					: "w-full max-w-full [&>*]:w-full [&>*]:py-0",
			)}
		>
			{person ? (
				<>
					<BubbleDots />
					<Clipped>{children}</Clipped>
				</>
			) : (
				children
			)}
		</ChatMessage>
	);
}
