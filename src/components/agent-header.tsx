import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard } from "@/components/dashboard-data";
import { Button } from "@/components/ui/button";
import { useIcons } from "@/lib/icon-context";

/** Above the conversation: the way back on a phone, past chats, and the coins. */
export function AgentHeader({ children }: { children?: ReactNode }) {
	const BackIcon = useIcons()["arrow-left"];
	const { balance } = useDashboard();
	const coins = balance.status === "ready" ? balance.data : null;
	return (
		<div className="flex min-h-11 shrink-0 items-center justify-end gap-2 px-4 md:px-6">
			<Button
				className="mr-auto -ml-3 size-11 md:hidden [&_svg]:size-6!"
				size="icon"
				variant="ghost"
				aria-label="Back to Dashboard"
				render={<Link to="/" />}
			>
				<BackIcon />
			</Button>
			{children}
			{/* Beside the sidebar, which has it, this would say it twice. */}
			{coins !== null && <CoinBadge count={coins} className="md:hidden" />}
		</div>
	);
}
