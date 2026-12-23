import type { ReactNode } from "react";
import { AppToaster } from "@/components/app-toaster";
import { FluidRoot } from "@/components/fluid-root";
import { ThemeProvider } from "@/components/theme-provider";

// Theme (light by default, D flips) outside, FluidRoot inside it:
// FluidProvider carries the pinned Fluid settings — pill corners, default
// size step, Fluid Functionalism icons — so every component follows.
// Change a value in fluid-root.tsx and the whole app follows.
// Signing in and the person's data belong to the app's pages: see routes/_app.tsx.
export function Providers({ children }: { children: ReactNode }) {
	return (
		<ThemeProvider defaultTheme="light">
			<FluidRoot>
				{children}
				<AppToaster />
			</FluidRoot>
		</ThemeProvider>
	);
}
