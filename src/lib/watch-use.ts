// How people use the app, for PostHog: what a recording may show, which button was
// pressed, and where someone got stuck. Only our own fixed words are ever readable.
// Anything else on screen (jobs, people, mail, resumes, answers) is hidden.
// This says what someone did, never how they felt.

/** Our own labels. Never add one that can be an answer, such as Yes or No. */
const OUR_WORDS = new Set([
	// Getting around
	"Dashboard", "Agent", "Browse jobs", "Auto Apply", "Tracker", "Networking",
	"Interview", "Profile", "Back to Dashboard", "Go to dashboard", "Components",
	"Take a tour", "Live data", "Dummy data", "Tsenta menu", "Past chats", "New chat",
	"Start a new chat", "Ask Mochi", "Top matches", "Your progress", "Your application",
	"Tailored resume", "Close", "Close job details", "Back to job details",
	"Close walkthrough", "Back", "Next", "Done", "Show more", "Show less", "Upgrade",
	// Signing in
	"Sign in to Tsenta", "Check your email", "Email", "Code", "Send code", "Sign in",
	"Use a different email", "Sign out",
	// Applying
	"Apply", "Apply again", "Applying", "Continue", "Continue applying", "Needs you",
	"View application", "Hide application", "Review", "Open", "Send", "Approve",
	"Approve and send", "Make changes", "Change it", "Use my own", "Send with my own",
	"Skip", "Skip this job", "Stop applying", "Not now", "Try again", "Check again",
	"Change my answers", "I’ve added it", "Open Tsenta", "Find more jobs",
	"Show similar jobs",
	// The brief and notes
	"Explore with Mochi", "Ask for a referral", "Do it with Mochi",
	"Go through it with Mochi", "Plan it with Mochi", "Practise with Mochi",
	"Write it with Mochi", "Open in LinkedIn", "Open in email", "Copy", "Copied",
	"Copy email", "Ask again", "Search matching roles",
]);

/** A label we wrote, without the name or number in it, or undefined. */
function ourWords(text: string) {
	const words = text.trim().replace(/\s+/g, " ");
	if (OUR_WORDS.has(words)) return words;
	if (/^Write to /.test(words)) return "Write to someone";
	if (/^Apply to \d+$/.test(words)) return "Apply to all";
	return undefined;
}

/** Counts every chat as the one page `/agent` on heatmaps. PostHog collects only the exact
 * addresses on its list, and each chat has its own. Its `before_send`. */
export function oneChatPage<
	E extends { event: string; properties: Record<string, unknown> } | null,
>(sent: E): E {
	const byAddress = sent?.properties.$heatmap_data;
	if (sent?.event !== "$$heatmap" || !byAddress) return sent;
	const pages: Record<string, unknown[]> = {};
	for (const [address, points] of Object.entries(byAddress)) {
		const page = /\/agent[?#]/.test(address)
			? address.replace(/[?#].*$/, "")
			: address;
		pages[page] = [...(pages[page] ?? []), ...points];
	}
	return { ...sent, properties: { ...sent.properties, $heatmap_data: pages } };
}

export function maskText(text: string) {
	const words = text.trim();
	if (!words || OUR_WORDS.has(words.replace(/\s+/g, " "))) return text;
	// Short words all look the same: their length alone could give an answer away.
	return words.length <= 8 ? "*****" : text.replace(/\S/g, "*");
}

const PLAIN = new Set([
	"class", "role", "type", "rel", "dir", "lang", "width", "height", "hidden",
	"inert", "disabled", "tabindex", "media", "as",
]);

/** Keeps what the layout needs. Links, pictures, titles, labels and ids (one is made from
 * the question it belongs to) can hold content. */
export function maskAttribute(name: string, value: string, element?: Element) {
	// The recorder's own, such as the size of a blocked part and the styles.
	if (name.startsWith("rr_") || name.startsWith("_")) return value;
	if (PLAIN.has(name)) return value;
	if (name === "style") return /url\(/i.test(value) ? "" : value;
	if (element?.tagName === "LINK") return value;
	if (element?.namespaceURI === "http://www.w3.org/2000/svg") {
		return /href|label/i.test(name) ? "" : value;
	}
	// States such as data-open and data-side, which the styles depend on.
	if (name.startsWith("data-") && !/value|label|text|name/.test(name)) {
		return /^[a-z0-9_-]{0,24}$/.test(value) ? value : "";
	}
	return "";
}

/** Choices in a form can be about someone's health, origin or right to work. */
export const HIDDEN_PARTS = [
	"[role=listbox]", "[role=radiogroup]", "[role=radio]", "[role=checkbox]",
	"[role=switch]", "[role=slider]", "[role=grid]", "input[type=file]",
	"input[type=radio]", "input[type=checkbox]", "iframe", "canvas",
].join(",");

const CONTROL = "button,a[href],[role=button],[role=menuitem],[role=tab]";

function nameOf(control: Element) {
	const label = control.getAttribute("aria-label");
	const words = label && ourWords(label);
	if (words) return words;
	// Fluid draws a label twice, to hold its width: the first one is enough.
	const texts = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
	let whole = "";
	while (texts.nextNode()) {
		const text = texts.currentNode.nodeValue ?? "";
		const found = ourWords(text);
		if (found) return found;
		whole += text;
	}
	return ourWords(whole) ?? "(hidden)";
}

type Send = (event: string, properties: Record<string, unknown>) => void;

/** Reports presses, and the three plain signs of being stuck. Returns how to stop. */
export function watchUse(send: Send) {
	let last: { button: string; at: number } | undefined;
	let presses: { x: number; y: number; at: number }[] = [];
	const since = () =>
		last && {
			after_button: last.button,
			seconds_after: Math.round((Date.now() - last.at) / 1000),
		};

	function down(event: PointerEvent) {
		if (!event.isPrimary) return;
		// A disabled button hears nothing itself, so look for one under the pointer.
		const { clientX: x, clientY: y } = event;
		for (const button of document.querySelectorAll(
			"button:disabled:not([aria-busy=true])",
		)) {
			const box = button.getBoundingClientRect();
			if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
			// Not one that is behind a panel.
			const top = document.elementFromPoint(x, y);
			if (!top || !(top.contains(button) || button.contains(top))) continue;
			send("disabled_button_pressed", { button: nameOf(button), ...since() });
			break;
		}
	}

	function click(event: MouseEvent) {
		// From a key press or from code, not a pointer.
		const byPointer = event.detail > 0;
		const target = event.target instanceof Element ? event.target : null;
		if (target?.closest(HIDDEN_PARTS)) return;
		const control = target?.closest(CONTROL);
		const button = control ? nameOf(control) : undefined;
		const at = Date.now();
		if (byPointer && !target?.closest("input,textarea,[contenteditable]")) {
			const { clientX: x, clientY: y } = event;
			presses = presses.filter(
				(one) => at - one.at < 1_000 && Math.hypot(one.x - x, one.y - y) < 30,
			);
			presses.push({ x, y, at });
			if (presses.length === 3) {
				send("repeated_press", { button: button ?? "(not a button)", ...since() });
			}
		}
		if (button) {
			send("button_pressed", { button, ...since() });
			last = { button, at };
		}
	}

	// Before the app's own handlers, which can take the button off the page.
	document.addEventListener("pointerdown", down, true);
	document.addEventListener("click", click, true);
	return () => {
		document.removeEventListener("pointerdown", down, true);
		document.removeEventListener("click", click, true);
	};
}
