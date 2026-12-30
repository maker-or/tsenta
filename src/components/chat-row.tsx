import {
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { MochiWaiting, type Waiting } from "@/components/cant-reach-tsenta";
import {
	MochiStage,
	SceneRowProvider,
	useSceneRow,
} from "@/components/mochi-scene";
import { PersonFace } from "@/components/person-face";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "@/components/ui/chat-message";
import { useTouchPrimary } from "@/hooks/use-touch-primary";
import { cn } from "@/lib/utils";

const PICTURE = "size-11 shrink-0 md:size-13";

/**
 * One turn in the conversation: a picture, then what they said. Mochi is on
 * the left, the person on the right with a drawn face, the same for everyone. The
 * side and the picture say who is talking, so the name is only for screen readers.
 * When something goes wrong, Mochi's picture turns into a scene of that, and what it
 * was saying is put away for as long as that lasts.
 */
export function ChatRow({
	from,
	thinking = false,
	waiting,
	aside,
	children,
}: {
	from: "mochi" | "person";
	/** Mochi is still busy, and nothing else on screen is moving to show it. */
	thinking?: boolean;
	/** Set when it is Tsenta that Mochi waits for, and not its own words. */
	waiting?: Waiting | null;
	/** Beside the cloud: a way to stop what Mochi is busy with. */
	aside?: ReactNode;
	children?: ReactNode;
}) {
	const { scene, report } = useSceneRow();
	const words = (
		<div
			className={cn(
				"relative flex min-w-0 flex-1 flex-col gap-3",
				// Mochi's first line sits level with the middle of the picture, and
				// stays there while a reply grows.
				from === "mochi" && children && "pt-2.5 md:pt-3.5",
				// Still there, so nothing someone filled in is lost.
				scene && "hidden",
			)}
		>
			<span className="sr-only">{from === "mochi" ? "Mochi" : "You"}</span>
			<SceneRowProvider value={report}>
				{children}
				{/* Beside Mochi, or under the words when a reply has begun. */}
				{thinking && (
					<div className="flex flex-wrap items-center gap-3">
						<MochiWaiting on={waiting} />
						{!scene && aside}
					</div>
				)}
			</SceneRowProvider>
		</div>
	);
	if (from === "mochi") {
		return (
			<div className="flex w-full flex-col gap-3">
				<MochiStage scene={scene}>{words}</MochiStage>
				{/* Stopping is wanted most when it looks stuck. In line with the words. */}
				{scene && thinking && aside && (
					<div className="flex flex-wrap gap-3 pl-13.5 empty:hidden md:pl-16">
						{aside}
					</div>
				)}
			</div>
		);
	}
	return (
		// The person's face is at the end of the message, where the bubble's dots lead.
		<div className="flex w-full flex-row-reverse items-end gap-2.5 md:gap-3">
			<PersonFace className={cn(PICTURE, "text-[#4169f5]")} />
			{words}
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
export function BubbleDots() {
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

/** Shorter than the phone's own, which ends the press once it selects a word. */
const LONG_PRESS_MS = 400;
/** A finger that moves further than this is scrolling. */
const PRESS_SLOP = 10;

/** Shows the buttons `ref` is on after a long press, until a tap anywhere else. */
function useLongPress(enabled: boolean) {
	const ref = useRef<HTMLSpanElement>(null);
	const press = useRef({ timer: 0, x: 0, y: 0 });
	const [shown, setShown] = useState(false);
	const cancel = () => window.clearTimeout(press.current.timer);
	useEffect(() => () => window.clearTimeout(press.current.timer), []);
	useEffect(() => {
		if (!shown) return;
		const hide = (event: PointerEvent) => {
			if (!ref.current?.contains(event.target as Node)) setShown(false);
		};
		document.addEventListener("pointerdown", hide, true);
		return () => document.removeEventListener("pointerdown", hide, true);
	}, [shown]);
	return {
		ref,
		shown,
		...(enabled && {
			onPointerDown: ({ clientX: x, clientY: y }: ReactPointerEvent) => {
				cancel();
				const timer = window.setTimeout(() => setShown(true), LONG_PRESS_MS);
				press.current = { timer, x, y };
			},
			onPointerMove: ({ clientX, clientY }: ReactPointerEvent) => {
				const { x, y } = press.current;
				if (Math.hypot(clientX - x, clientY - y) > PRESS_SLOP) cancel();
			},
			onPointerUp: cancel,
			onPointerCancel: cancel,
		}),
	};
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
	/** Buttons under the words. They show on hover, and on touch after a long press. */
	actions?: ReactNode;
	children: ReactNode;
}) {
	const person = from === "person";
	const isTouch = useTouchPrimary();
	const { ref, shown, ...press } = useLongPress(isTouch && Boolean(actions));
	return (
		<ChatMessage
			{...press}
			from={person ? "user" : "assistant"}
			actions={
				actions && (
					// Lines the icons, not their buttons, up with the text.
					<span
						ref={ref}
						className={cn(
							"flex",
							person ? "mr-1" : "-ml-[11px]",
							isTouch && "transition-opacity duration-150",
							isTouch &&
								!shown &&
								"pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100",
						)}
					>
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
