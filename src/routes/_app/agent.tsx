import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { useCallback, useState } from "react";
import { AgentChat } from "@/components/agent-chat";
import { AgentHeader } from "@/components/agent-header";
import { PastChats } from "@/components/past-chats";
import { useSession } from "@/components/session";
import { api } from "../../../convex/_generated/api";

// `/agent` is a new chat. `/agent?chat=<id>` is that chat, so a reload and the
// back button return to it. Only its owner can open it: the server checks.
export const Route = createFileRoute("/_app/agent")({
	validateSearch: (search): { chat?: string } =>
		typeof search.chat === "string" ? { chat: search.chat } : {},
	component: Agent,
});

function Agent() {
	const navigate = Route.useNavigate();
	const { chat } = Route.useSearch();
	const { token } = useSession();
	const chats = useQuery(api.chats.list, { sessionToken: token });
	const saveChat = useMutation(api.chats.save);
	const onSent = useCallback(
		(chatId: string, title: string, sent: number) => {
			// The next message tries again, and the chat itself is fine without it.
			saveChat({ sessionToken: token, chatId, title, sent }).catch(() => {});
		},
		[saveChat, token],
	);
	function startNew() {
		if (chat === undefined) {
			// Already at a new chat's address, so nothing there would change.
			setOpen(({ key }) => ({ key: key + 1, chat, created: "" }));
			return;
		}
		void navigate({ search: {} });
	}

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
			onNewChat={startNew}
			onSent={onSent}
			header={
				<AgentHeader>
					<PastChats
						chats={chats}
						current={chat}
						onOpen={(id) => void navigate({ search: { chat: id } })}
						onNew={startNew}
					/>
				</AgentHeader>
			}
		/>
	);
}
