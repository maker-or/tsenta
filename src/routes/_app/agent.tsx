import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AgentChat } from "@/components/agent-chat";
import { CoinBadge } from "@/components/coin-badge";
import { useDashboard } from "@/components/dashboard-data";
import { Button } from "@/components/ui/button";
import { useIcons } from "@/lib/icon-context";

// `/agent` is a new chat. `/agent?chat=<id>` is that chat, so a reload and the
// back button return to it. Only its owner can open it: the server checks.
export const Route = createFileRoute("/_app/agent")({
	validateSearch: (search): { chat?: string } =>
		typeof search.chat === "string" ? { chat: search.chat } : {},
	component: Agent,
});

function Agent() {
	const icons = useIcons();
	const navigate = Route.useNavigate();
	const { chat } = Route.useSearch();
	const { balance } = useDashboard();
	const coins = balance.status === "ready" ? balance.data : null;

	// A new chat gets its address once it exists, and must stay mounted then.
	// Any other change of address opens another chat, so it remounts.
	const [open, setOpen] = useState({ key: 0, chat, created: "" });
	if (chat !== open.chat) {
		const named = chat !== undefined && chat === open.created;
		setOpen({ key: named ? open.key : open.key + 1, chat, created: "" });
	}

	return (
		<AgentChat
			key={open.key}
			chatId={open.chat}
			onChatCreated={(created) => {
				setOpen((current) => ({ ...current, created }));
				void navigate({ search: { chat: created }, replace: true });
			}}
			onNewChat={() => void navigate({ search: {} })}
			header={
				<div className="flex min-h-11 shrink-0 justify-end px-4 md:px-6">
					<Button
						className="mr-auto md:hidden"
						size="compact"
						variant="ghost"
						leadingIcon={icons["arrow-left"]}
						render={<Link to="/" />}
					>
						Dashboard
					</Button>
					{coins !== null && <CoinBadge count={coins} />}
				</div>
			}
		/>
	);
}
