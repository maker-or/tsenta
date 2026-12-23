import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardProvider } from "@/components/dashboard-data";
import { SessionProvider } from "@/components/session";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

// The shell shared by the dashboard and the agent, so the sidebar stays put
// while moving between them. SessionProvider shows the sign-in screen until there is
// a signed-in user.
export const Route = createFileRoute("/_app")({ component: App });

function App() {
	return (
		<SessionProvider>
			<DashboardProvider>
				<SidebarProvider>
					<AppSidebar />
					<SidebarInset className="bg-surface-1">
						<Outlet />
					</SidebarInset>
				</SidebarProvider>
			</DashboardProvider>
		</SessionProvider>
	);
}
