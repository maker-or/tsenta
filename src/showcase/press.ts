import { type RefObject, useEffect } from "react";
import type { PRESSES } from "@/showcase/pretend-applying";

/** What to press for a result to look at: any of them, since all end the same way. */
export const ANY_BUTTON = ["Approve", "Approve and send", "Skip this job"];
/** Whether this is a result to show, and not the buttons waiting to be pressed. */
export const isResult = (press: keyof typeof PRESSES) => press !== "works";

/**
 * Presses the real buttons with these words, one after another, so nobody has to do it
 * to see what comes of it. A list in the list is any one of those.
 */
export function usePress(
	root: RefObject<HTMLElement | null>,
	steps: (string | string[])[],
) {
	const plan = JSON.stringify(steps);
	useEffect(() => {
		const left: (string | string[])[] = JSON.parse(plan);
		if (!left.length) return;
		const timer = window.setInterval(() => {
			const names = [left[0]].flat();
			const button = [...(root.current?.querySelectorAll("button") ?? [])].find(
				(one) => !one.disabled && names.includes(one.textContent?.trim() ?? ""),
			);
			if (!button) return;
			left.shift();
			if (!left.length) window.clearInterval(timer);
			button.click();
		}, 50);
		return () => window.clearInterval(timer);
	}, [root, plan]);
}
