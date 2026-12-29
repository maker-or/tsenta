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
import { MoodProvider } from "@/components/mood";
import {
	errorMessage,
	SessionProvider,
	useSession,
} from "@/components/session";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useWalkthrough, WalkthroughProvider } from "@/components/walkthrough";

// The shell shared by the dashboard and the agent, so the sidebar stays put
// while moving between them. SessionProvider shows the sign-in screen until there is
// a signed-in user.
export const Route = createFileRoute("/_app")({ component: App });

function Logo() {
	const { state, ask } = useLatestBrief();
	const { mode, setMode } = useSession();
	const { start } = useWalkthrough();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	return (
		<LogoMenu
			brief={state}
			onBrief={ask}
			onTour={start}
			onComponents={() => {
				void navigate({ to: "/components" });
			}}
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
	const { pathname } = useLocation();
	return (
		<SessionProvider>
			<MoodProvider page={pathname}>
				<DashboardProvider>
					<BriefProvider>
						<WalkthroughProvider>
							<SidebarProvider>
								<AppSidebar logo={<Logo />} brief={<LatestBrief />} />
								<SidebarInset className="bg-surface-1">
									<Outlet />
								</SidebarInset>
							</SidebarProvider>
						</WalkthroughProvider>
					</BriefProvider>
				</DashboardProvider>
			</MoodProvider>
		</SessionProvider>
	);
}
