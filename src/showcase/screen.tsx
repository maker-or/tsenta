import { useEffect, useRef, useState } from "react";
import { THEME_KEY, useTheme } from "@/components/theme-provider";
import { type Entry, settle, type Values } from "@/showcase/entry";

// A whole screen of the app lays itself out by the size of its window, and has parts
// that stick to that window's edges. So on the canvas it gets a window of its own.

type State = { values: Values; round: number };

/** The window on the canvas. It tells the page inside which state to be in. */
export function ScreenFrame({
	entry,
	values,
	round,
	height,
}: State & { entry: Entry; height: number }) {
	const frame = useRef<HTMLIFrameElement>(null);
	const state = JSON.stringify({ values, round });
	useEffect(() => {
		const tell = () =>
			frame.current?.contentWindow?.postMessage(
				JSON.parse(state),
				window.location.origin,
			);
		tell();
		// The page inside says when it has loaded, and is told again then.
		const onMessage = ({ source, data }: MessageEvent) => {
			if (source === frame.current?.contentWindow && data === "ready") tell();
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, [state]);
	return (
		<iframe
			ref={frame}
			title={entry.name}
			// The page it is on shows its own screens: /components or /v2.
			src={`${window.location.pathname}?screen=${entry.id}`}
			className="block w-full"
			style={{ height }}
		/>
	);
}

/** The page inside. Opened by itself, it is the component in its first state. */
export function Screen({ entry }: { entry: Entry }) {
	const { Demo } = entry;
	const alone = window.parent === window;
	const [state, setState] = useState<State | null>(
		alone ? { values: settle(entry, entry.start), round: 0 } : null,
	);
	const [restarts, setRestarts] = useState(0);
	useSharedTheme();

	useEffect(() => {
		if (alone) return;
		const onMessage = ({ source, origin, data }: MessageEvent) => {
			if (source === window.parent && origin === window.location.origin) {
				setState(data);
			}
		};
		// Zooming is the canvas's, wherever the pointer is.
		const onWheel = (event: WheelEvent) => {
			if (!event.ctrlKey && !event.metaKey) return;
			event.preventDefault();
			const frame = window.frameElement;
			if (!frame) return;
			const { left, top, width } = frame.getBoundingClientRect();
			const scale = width / window.innerWidth;
			frame.dispatchEvent(
				new WheelEvent("wheel", {
					bubbles: true,
					cancelable: true,
					ctrlKey: true,
					deltaY: event.deltaY,
					clientX: left + event.clientX * scale,
					clientY: top + event.clientY * scale,
				}),
			);
		};
		window.addEventListener("message", onMessage);
		window.addEventListener("wheel", onWheel, { passive: false });
		window.parent.postMessage("ready", window.location.origin);
		return () => {
			window.removeEventListener("message", onMessage);
			window.removeEventListener("wheel", onWheel);
		};
	}, [alone]);

	// Links into the app would leave this page for the real one.
	useEffect(() => {
		const onClick = (event: MouseEvent) => {
			const link = (event.target as Element).closest?.("a");
			if (link?.origin === window.location.origin) event.preventDefault();
		};
		window.addEventListener("click", onClick, { capture: true });
		return () =>
			window.removeEventListener("click", onClick, { capture: true });
	}, []);

	return (
		state && (
			<Demo
				key={`${restarts}:${JSON.stringify(state)}`}
				values={state.values}
				restart={() => setRestarts((count) => count + 1)}
			/>
		)
	);
}

/** Light and dark switch together on the canvas and in the windows on it. */
export function useSharedTheme() {
	const { applyTheme } = useTheme();
	useEffect(() => {
		// Fires in every window but the one that made the change.
		const onStorage = ({ key, newValue }: StorageEvent) => {
			if (key === THEME_KEY && (newValue === "light" || newValue === "dark")) {
				// Saving it again would set the windows off against each other.
				applyTheme(newValue);
			}
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [applyTheme]);
}
