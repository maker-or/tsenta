import { createFileRoute } from "@tanstack/react-router";
import { ComponentsPage } from "@/showcase/page";

// Every component we put together ourselves, in every state it can be in. The real
// components with made-up data: nothing here signs in or reaches the server.
// `/components?show=<id>` opens one of them. `/components?screen=<id>` is a whole
// screen without the canvas around it, as the canvas loads it.
// Use ComponentsPage only as the component, so the rest of the app doesn't load it.
export const Route = createFileRoute("/components")({
	ssr: false,
	validateSearch: ({ show, screen }): { show?: string; screen?: string } => ({
		...(typeof show === "string" && { show }),
		...(typeof screen === "string" && { screen }),
	}),
	component: ComponentsPage,
});
