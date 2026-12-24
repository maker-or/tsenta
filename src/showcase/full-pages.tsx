import { type EmptyTab, HireMeState } from "@/components/hire-me-state";
import { NotFound } from "@/components/no-page";
import { Connecting } from "@/components/session";
import { defineEntry, type Named } from "@/showcase/entry";

const PAGES: Record<"connecting" | "offline" | "missing", Named> = {
	connecting: ["Connecting", "The app is opening and reaching our server."],
	offline: [
		"Can’t connect",
		"We can’t reach our server, often because the internet is down.",
	],
	missing: [
		"Wrong address",
		"Someone opened a link to a page that doesn’t exist.",
	],
};

/** What the sidebar opens for the tabs nobody has built yet. */
const EMPTY_TABS: Record<EmptyTab, Named> = {
	"Browse jobs": ["Browse jobs", "The cat with the empty wallet."],
	"Auto Apply": ["Auto Apply", "The Mona Lisa with muscles."],
	Tracker: ["Tracker", "Harold, hiding the pain."],
	Networking: ["Networking", "The awkward handshake."],
	Interview: ["Interview", "The puppy in a suit."],
};

export const fullPages = defineEntry<{
	state: keyof typeof PAGES | EmptyTab;
}>({
	id: "full-pages",
	name: "Full pages",
	widths: { desktop: 1100, phone: 390 },
	heights: { desktop: 760, phone: 780 },
	topics: [
		{ name: "Pages", states: PAGES },
		{ name: "Not built yet", states: EMPTY_TABS },
	],
	start: { state: "connecting" },
	Demo({ values }) {
		switch (values.state) {
			case "connecting":
				return <Connecting stayAt="logo" />;
			case "offline":
				return <Connecting stayAt="offline" />;
			case "missing":
				return <NotFound />;
			default:
				return <HireMeState tab={values.state} onBack={() => {}} />;
		}
	},
});
