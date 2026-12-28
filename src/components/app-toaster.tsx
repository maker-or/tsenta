"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Elevated } from "@/lib/elevated";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

const REFRESH_TOAST_ID = "refresh-latest-info";
const REFRESH_TOAST_DURATION_MS = 6000;
const TOAST_WIDTH_PX = 300;

function formatElapsed(startedAt: number) {
	const seconds = Math.max(1, Math.floor((Date.now() - startedAt) / 1000));
	return `${seconds} ${seconds === 1 ? "second" : "seconds"} ago`;
}

function RefreshStatusToast({
	toastId,
	startedAt,
}: {
	toastId: string | number;
	startedAt: number;
}) {
	const icons = useIcons();
	const { size } = useSizeContext();
	const [elapsed, setElapsed] = useState(() => formatElapsed(startedAt));

	useEffect(() => {
		const interval = window.setInterval(() => {
			setElapsed(formatElapsed(startedAt));
		}, 1000);
		return () => window.clearInterval(interval);
	}, [startedAt]);

	const CloseIcon = icons.x;

	return (
		<Elevated
			offset={2}
			shadowLevel={3}
			role="status"
			aria-live="polite"
			className="flex w-full items-center gap-3 rounded-2xl border border-border/80 px-4 py-3"
		>
			<div className="min-w-0 flex-1">
				<p
					className={cn(
						typeClass("body", size),
						"truncate text-foreground leading-snug",
					)}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					Fetched the latest information
				</p>
				<p
					className="text-muted-foreground text-xs leading-snug tabular-nums"
					style={{ fontVariationSettings: fontWeights.normal }}
				>
					{elapsed}
				</p>
			</div>

			<button
				type="button"
				onClick={() => toast.dismiss(toastId)}
				aria-label="Dismiss notification"
				className="flex size-6 shrink-0 items-center max-md:-my-2 max-md:size-10 max-md:[&_svg]:size-5 justify-center rounded-full text-muted-foreground transition-colors duration-80 hover:bg-hover hover:text-foreground active:bg-active active:text-foreground focus-visible:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
			>
				<CloseIcon className="size-3.5" strokeWidth={1.75} />
			</button>
		</Elevated>
	);
}

const UNDO_TOAST_ID = "undo";

function UndoToast({
	message,
	action,
	onUndo,
}: {
	message: string;
	action: string;
	onUndo: () => void;
}) {
	const { size } = useSizeContext();
	return (
		<Elevated
			offset={2}
			shadowLevel={3}
			role="status"
			aria-live="polite"
			className="flex w-full items-center gap-3 rounded-2xl border border-border/80 py-2 pr-2 pl-4"
		>
			<p
				className={cn(
					typeClass("body", size),
					"min-w-0 flex-1 truncate text-foreground",
				)}
			>
				{message}
			</p>
			<Button variant="secondary" size="compact" onClick={onUndo}>
				{action}
			</Button>
		</Elevated>
	);
}

/** Say what was just done, with a way back. A newer one takes its place. */
export function showUndoToast(
	message: string,
	onUndo: () => void,
	action = "Undo",
) {
	toast.custom(
		(id) => (
			<UndoToast
				message={message}
				action={action}
				onUndo={() => {
					toast.dismiss(id);
					onUndo();
				}}
			/>
		),
		{ id: UNDO_TOAST_ID, duration: REFRESH_TOAST_DURATION_MS },
	);
}

const APPLYING_TOAST_ID = "applying";

/**
 * Waits before starting something that costs, with a way back. Returns a function that
 * starts it at once. It starts by the clock, not when the toast closes: swiping it away
 * isn't taking it back.
 */
export function startUnlessUndone(
	message: string,
	start: () => void,
	onUndo: () => void,
) {
	let waiting = true;
	function finish(then: () => void) {
		if (!waiting) return;
		waiting = false;
		window.clearTimeout(timer);
		toast.dismiss(APPLYING_TOAST_ID);
		then();
	}
	const timer = window.setTimeout(
		() => finish(start),
		REFRESH_TOAST_DURATION_MS,
	);
	toast.custom(
		() => (
			<UndoToast
				message={message}
				action="Undo"
				onUndo={() => finish(onUndo)}
			/>
		),
		{ id: APPLYING_TOAST_ID, duration: Number.POSITIVE_INFINITY },
	);
	return () => finish(start);
}

/** Tell the user fresh data arrived. `loadedAt` is when it did. */
export function showRefreshToast(loadedAt: number) {
	toast.custom(
		(id) => <RefreshStatusToast toastId={id} startedAt={loadedAt} />,
		{ id: REFRESH_TOAST_ID, duration: REFRESH_TOAST_DURATION_MS },
	);
}

export function AppToaster() {
	const { resolvedTheme } = useTheme();

	return (
		<Toaster
			position="top-center"
			theme={resolvedTheme}
			offset={{ top: "calc(16px + env(safe-area-inset-top, 0px))" }}
			mobileOffset={{ top: "calc(12px + env(safe-area-inset-top, 0px))" }}
			swipeDirections={["top"]}
			// A class, so Sonner's narrower width on phones still wins.
			toastOptions={{ className: "w-full" }}
			style={{ "--width": `${TOAST_WIDTH_PX}px` } as CSSProperties}
		/>
	);
}
