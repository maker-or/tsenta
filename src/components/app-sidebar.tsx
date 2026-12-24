import { Link, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useDashboard } from "@/components/dashboard-data";
import { SidebarProfile } from "@/components/sidebar-profile";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";
import { UpgradeCreditsCard } from "@/components/upgrade-credits-card";
import { type IconName, useIcons } from "@/lib/icon-context";

const NAV_ITEMS = [
	{ label: "Dashboard", icon: "home" },
	{ label: "Agent", icon: "brain" },
	{ label: "Browse jobs", icon: "search" },
	{ label: "Auto Apply", icon: "rocket" },
	{ label: "Tracker", icon: "square-library" },
	{ label: "Networking", icon: "users" },
	{ label: "Interview", icon: "message-circle" },
] as const satisfies readonly { label: string; icon: IconName }[];

const HOME_TABS = [
	"Browse jobs",
	"Auto Apply",
	"Tracker",
	"Networking",
	"Profile",
	"Interview",
] as const;

export type HomeTab = (typeof HOME_TABS)[number];
export type NavLabel = (typeof NAV_ITEMS)[number]["label"] | "Profile";

export function asHomeTab(value: unknown): HomeTab | undefined {
	return HOME_TABS.find((label) => label === value);
}

function navLink(label: (typeof NAV_ITEMS)[number]["label"]) {
	// The button puts the icon and label inside the link.
	if (label === "Agent") return <Link to="/agent" />;
	return <Link to="/" search={label === "Dashboard" ? {} : { tab: label }} />;
}

export function AppSidebar({
	brief,
	logo,
}: {
	brief: ReactNode;
	/** The logo, with its menu. */
	logo: ReactNode;
}) {
	const { pathname, search } = useLocation();
	const active: NavLabel =
		pathname === "/agent" ? "Agent" : (asHomeTab(search.tab) ?? "Dashboard");
	const icons = useIcons();
	const { balance } = useDashboard();
	const { isMobile, setOpenMobile } = useSidebar();
	const closeDrawer = () => setOpenMobile(false);

	return (
		<Sidebar bordered={false} className="bg-surface-1">
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-y-0 right-0 w-px"
				style={{
					background:
						"linear-gradient(180deg, transparent 0%, transparent 36%, var(--border) 50%, transparent 64%, transparent 100%)",
				}}
			/>
			<SidebarHeader className="px-4 pt-1.5 pb-2">{logo}</SidebarHeader>
			<SidebarContent>
				<SidebarGroup className="pt-8">
					<SidebarGroupContent>
						<SidebarMenu>
							{NAV_ITEMS.map(({ label, icon }) => (
								<SidebarMenuItem key={label}>
									<SidebarMenuButton
										icon={icons[icon]}
										isActive={active === label}
										render={navLink(label)}
										onClick={closeDrawer}
										className="max-md:h-12 max-md:text-[17px] [&_svg]:size-[18px] max-md:[&_svg]:size-6 data-[active=true]:[&_svg]:text-blue-500"
									>
										{label}
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter className="gap-3 p-4">
				{/* A phone has it on the dashboard, behind the drawer. */}
				{!isMobile && brief}
				{balance.status === "ready" && balance.data !== null && (
					<UpgradeCreditsCard count={balance.data} />
				)}
				<SidebarProfile isActive={active === "Profile"} onClick={closeDrawer} />
			</SidebarFooter>
		</Sidebar>
	);
}
