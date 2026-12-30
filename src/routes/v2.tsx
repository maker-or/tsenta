import { createFileRoute } from "@tanstack/react-router";
import { V2Page } from "@/v2/page";

// Three other versions of the home screen, next to each other. Made-up data, like
// `/components`: nothing here signs in or reaches the server.
// `/v2?show=a` goes to one of them, and `/v2?screen=a` is only that screen.
export const Route = createFileRoute("/v2")({
	ssr: false,
	validateSearch: ({ show, screen }): { show?: string; screen?: string } => ({
		...(typeof show === "string" && { show }),
		...(typeof screen === "string" && { screen }),
	}),
	component: V2Page,
});
