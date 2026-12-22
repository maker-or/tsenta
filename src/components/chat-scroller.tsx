import { type ComponentProps, useState } from "react";
import { createPortal } from "react-dom";
import {
	MessageScroller,
	MessageScrollerButton,
} from "@/components/ui/message-scroller";

/**
 * Fluid's MessageScroller with its "scroll to latest" button. The scroller
 * renders its children inside the part that scrolls, so a button placed there
 * moves away with the messages. This puts it in the outer frame, which stays.
 */
export function ChatScroller({
	children,
	...props
}: Omit<ComponentProps<typeof MessageScroller>, "ref">) {
	const [frame, setFrame] = useState<HTMLDivElement | null>(null);
	return (
		<MessageScroller ref={setFrame} {...props}>
			{children}
			{frame && createPortal(<MessageScrollerButton />, frame)}
		</MessageScroller>
	);
}
