import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import posthog from "posthog-js";
import { Crashed, NotFound } from "./components/no-page";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
	const router = createTanStackRouter({
		routeTree,
		scrollRestoration: true,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
		defaultNotFoundComponent: NotFound,
		defaultErrorComponent: Crashed,
		// Errors the router's boundaries catch never reach window.onerror, so
		// capture_exceptions misses them.
		defaultOnCatch: (error) => {
			// Deferred: on the first render this runs before PostHogProvider's init.
			setTimeout(() => {
				if (posthog.__loaded) posthog.captureException(error);
			});
		},
	});

	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
