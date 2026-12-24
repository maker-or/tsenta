import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { useCallback, useState } from "react";
import { AgentChat } from "@/components/agent-chat";
import { AgentHeader } from "@/components/agent-header";
import { useAskedCount } from "@/components/agent-prompt";
import { PastChats } from "@/components/past-chats";
import { useSession } from "@/components/session";
import { isMochiAgent, type MochiAgent } from "@/lib/mochi-agents";
import { api } from "../../../convex/_generated/api";

// `/agent` is a new chat. `/agent?chat=<id>` is that chat, so a reload and the
// back button return to it. `with` says which Mochi it is with, unless it is the general
// one: each has its own address. Only its owner can open it: the server checks.
const chatAddress = (chat: string, agent: unknown) => ({
	chat,
	...(isMochiAgent(agent) && agent !== "general" && { with: agent }),
});

export const Route = createFileRoute("/_app/agent")({
	validateSearch: (search): { chat?: string; with?: MochiAgent } =>
		typeof search.chat === "string"
			? chatAddress(search.chat, search.with)
			: {},
	component: Agent,
});

function Agent() {
	const navigate = Route.useNavigate();
	const { chat, with: agentName } = Route.useSearch();
	const { token } = useSession();
	const chats = useQuery(api.chats.list, { sessionToken: token });
	const saveChat = useMutation(api.chats.save);
	const onSent = useCallback(
		(chatId: string, title: string, sent: number, agent: MochiAgent) => {
			// The next message tries again, and the chat itself is fine without it.
			saveChat({ sessionToken: token, chatId, title, sent, agent }).catch(
				() => {},
			);
		},
		[saveChat, token],
	);
	function startNew() {
		if (chat === undefined) {
			// Already at a new chat's address, so nothing there would change.
			setOpen((now) => ({ ...now, key: now.key + 1, chat, created: "" }));
			return;
		}
		void navigate({ search: {} });
	}

	// A new chat gets its address once it exists, and must stay mounted then.
	// Any other change of address opens another chat, so it remounts.
	const asked = useAskedCount();
	const [open, setOpen] = useState({ key: 0, chat, created: "", asked });
	if (chat === undefined && open.chat === undefined && asked !== open.asked) {
		// Asked from the sidebar with a new chat open: the address stays the same.
		setOpen({ key: open.key + 1, chat, created: "", asked });
	} else if (chat !== open.chat) {
		const named = chat !== undefined && chat === open.created;
		setOpen({
			key: named ? open.key : open.key + 1,
			chat,
			created: "",
			asked,
		});
	}

	return (
		<AgentChat
			key={open.key}
			chatId={open.chat}
			agentName={open.chat ? (agentName ?? "general") : undefined}
			onChatCreated={(created, agent) => {
				setOpen((current) => ({ ...current, created }));
				void navigate({ search: chatAddress(created, agent), replace: true });
			}}
			onNewChat={startNew}
			onSent={onSent}
			header={
				<AgentHeader>
					<PastChats
						chats={chats}
						current={chat}
						onOpen={({ chatId, agent }) =>
							void navigate({ search: chatAddress(chatId, agent) })
						}
						onNew={startNew}
					/>
				</AgentHeader>
			}
		/>
	);
}
