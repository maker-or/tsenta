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

export const fullPages = defineEntry<{ state: keyof typeof PAGES }>({
	id: "full-pages",
	name: "Full pages",
	widths: { desktop: 1100, phone: 390 },
	heights: { desktop: 760, phone: 780 },
	topics: [{ name: "Pages", states: PAGES }],
	start: { state: "connecting" },
	Demo({ values }) {
		switch (values.state) {
			case "connecting":
				return <Connecting stayAt="logo" />;
			case "offline":
				return <Connecting stayAt="offline" />;
			case "missing":
				return <NotFound />;
		}
	},
});
