import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { WentWrong } from "@/components/application-review";
import { MochiScene } from "@/components/mochi-scene";
import { Button } from "@/components/ui/button";

function Page({ children }: { children: ReactNode }) {
	return (
		<main className="grid min-h-dvh place-content-center justify-items-center gap-4 bg-surface-1 p-6">
			{children}
			<Button
				variant="ghost"
				size="compact"
				render={<Link to="/" search={{}} />}
			>
				Go to dashboard
			</Button>
		</main>
	);
}

/** A wrong address. */
export function NotFound() {
	return (
		<Page>
			<MochiScene kind="missing" />
		</Page>
	);
}

/** Something broke while showing a page. */
export function Crashed({ reset }: { reset: () => void }) {
	return (
		<Page>
			<div className="flex flex-col items-center text-center *:items-center">
				<WentWrong onRetry={reset} />
			</div>
		</Page>
	);
}
