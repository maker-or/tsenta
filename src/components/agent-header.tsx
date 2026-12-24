import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard } from "@/components/dashboard-data";
import { Button } from "@/components/ui/button";
import { useIcons } from "@/lib/icon-context";

/** Above the conversation: the way back on a phone, past chats, and the coins. */
export function AgentHeader({ children }: { children?: ReactNode }) {
	const icons = useIcons();
	const { balance } = useDashboard();
	const coins = balance.status === "ready" ? balance.data : null;
	return (
		<div className="flex min-h-11 shrink-0 items-center justify-end gap-2 px-4 md:px-6">
			<Button
				className="mr-auto -ml-2 h-11 md:hidden"
				size="compact"
				variant="ghost"
				leadingIcon={icons["arrow-left"]}
				render={<Link to="/" />}
			>
				Dashboard
			</Button>
			{children}
			{/* Beside the sidebar, which has it, this would say it twice. */}
			{coins !== null && <CoinBadge count={coins} className="md:hidden" />}
		</div>
	);
}
