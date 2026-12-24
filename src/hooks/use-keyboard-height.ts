import { useEffect, useState } from "react";

/**
 * How much of the page the on-screen keyboard covers, in pixels. Android shrinks
 * the page itself, so there it is 0. iOS doesn't: it lays the keyboard over the
 * page and pushes the page up, which takes the top of a full-height screen away.
 */
export function useKeyboardHeight() {
	const [height, setHeight] = useState(0);
	useEffect(() => {
		const visible = window.visualViewport;
		if (!visible) return;
		const update = () => {
			// Zoomed in, less of the page shows for another reason.
			if (visible.scale > 1.01) return;
			const covered = Math.round(window.innerHeight - visible.height);
			// Less than this is a browser bar.
			setHeight(covered > 120 ? covered : 0);
		};
		update();
		visible.addEventListener("resize", update);
		return () => visible.removeEventListener("resize", update);
	}, []);
	// The screen fits above the keyboard now, so the push has nothing left to show.
	useEffect(() => {
		if (height) window.scrollTo(0, 0);
	}, [height]);
	return height;
}
