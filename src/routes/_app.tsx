import {
	createFileRoute,
	Outlet,
	useLocation,
	useNavigate,
} from "@tanstack/react-router";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardProvider } from "@/components/dashboard-data";
import {
	BriefProvider,
	LatestBrief,
	useLatestBrief,
} from "@/components/latest-brief";
import { LogoMenu } from "@/components/logo-menu";
import {
	errorMessage,
	SessionProvider,
	useSession,
} from "@/components/session";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

// The shell shared by the dashboard and the agent, so the sidebar stays put
// while moving between them. SessionProvider shows the sign-in screen until there is
// a signed-in user.
export const Route = createFileRoute("/_app")({ component: App });

function Logo() {
	const { state, ask } = useLatestBrief();
	const { mode, setMode } = useSession();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	return (
		<LogoMenu
			brief={state}
			onBrief={ask}
			mode={mode}
			onMode={async (next) => {
				try {
					await setMode(next);
					// The open chat is about the jobs of the mode they left.
					if (pathname === "/agent") await navigate({ to: "/agent" });
				} catch (error) {
					toast(errorMessage(error));
				}
			}}
		/>
	);
}

function App() {
	return (
		<SessionProvider>
			<DashboardProvider>
				<BriefProvider>
					<SidebarProvider>
						<AppSidebar logo={<Logo />} brief={<LatestBrief />} />
						<SidebarInset className="bg-surface-1">
							<Outlet />
						</SidebarInset>
					</SidebarProvider>
				</BriefProvider>
			</DashboardProvider>
		</SessionProvider>
	);
}
