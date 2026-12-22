import type { ReactNode } from "react";
import { AppToaster } from "@/components/app-toaster";
import { DashboardProvider } from "@/components/dashboard-data";
import { FluidRoot } from "@/components/fluid-root";
import { SessionProvider } from "@/components/session";
import { ThemeProvider } from "@/components/theme-provider";

// Theme (light by default, D flips) outside, FluidRoot inside it:
// FluidProvider carries the pinned Fluid settings — pill corners, default
// size step, Fluid Functionalism icons — so every component follows.
// Change a value in fluid-root.tsx and the whole app follows.
// SessionProvider shows the sign-in screen until there is a signed-in user.
export function Providers({ children }: { children: ReactNode }) {
	return (
		<ThemeProvider defaultTheme="light">
			<FluidRoot>
				<SessionProvider>
					<DashboardProvider>{children}</DashboardProvider>
				</SessionProvider>
				<AppToaster />
			</FluidRoot>
		</ThemeProvider>
	);
}
