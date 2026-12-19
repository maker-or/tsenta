"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { SUMMARY_LOAD_COMPLETE_MS } from "@/components/monthly-summary";
import { useTheme } from "@/components/theme-provider";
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
				className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-80 hover:bg-hover hover:text-foreground active:bg-active active:text-foreground focus-visible:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
			>
				<CloseIcon className="size-3.5" strokeWidth={1.75} />
			</button>
		</Elevated>
	);
}

export function AppToaster() {
	const { resolvedTheme } = useTheme();
	const startedAtRef = useRef<number | null>(null);

	useEffect(() => {
		if (startedAtRef.current === null) {
			startedAtRef.current = Date.now();
		}
		const startedAt = startedAtRef.current;

		const timer = window.setTimeout(() => {
			toast.custom(
				(id) => <RefreshStatusToast toastId={id} startedAt={startedAt} />,
				{
					id: REFRESH_TOAST_ID,
					duration: REFRESH_TOAST_DURATION_MS,
				},
			);
		}, SUMMARY_LOAD_COMPLETE_MS);

		return () => window.clearTimeout(timer);
	}, []);

	return (
		<Toaster
			position="top-center"
			theme={resolvedTheme}
			offset={{ top: "calc(16px + env(safe-area-inset-top, 0px))" }}
			mobileOffset={{ top: "calc(12px + env(safe-area-inset-top, 0px))" }}
			swipeDirections={["top"]}
			toastOptions={{ style: { width: "100%" } }}
			style={{ "--width": `${TOAST_WIDTH_PX}px` } as CSSProperties}
		/>
	);
}
