/** Pages on Tsenta's own site, from https://tsenta.com/agents.md. */
const PAGES = {
	dashboard: "https://dashboard.tsenta.com",
	pricing: "https://tsenta.com/pricing",
};

/** Tsenta also gives out links that sign the person in. Those stay on the server. */
export function openTsenta(page: keyof typeof PAGES) {
	window.open(PAGES[page], "_blank", "noopener,noreferrer");
}
