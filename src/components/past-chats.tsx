import { MochiAgentContext, MochiPicture } from "@/components/mochi-picture";
import { Button } from "@/components/ui/button";
import {
	DropdownContent,
	DropdownLabel,
	DropdownMenu,
	DropdownSeparator,
	DropdownTrigger,
} from "@/components/ui/dropdown";
import { MenuItem } from "@/components/ui/menu-item";
import {
	type IconComponent,
	type IconComponentProps,
	useIcons,
} from "@/lib/icon-context";
import type { MochiAgent } from "@/lib/mochi-agents";
import { cn } from "@/lib/utils";

export type PastChat = { chatId: string; title: string; agent?: MochiAgent };

/** Which Mochi a chat is with, small enough for a menu row. */
const pictureOf = (agent: MochiAgent) =>
	function ChatMochi({ className }: IconComponentProps) {
		return (
			<MochiAgentContext value={agent}>
				<span className={cn("flex", className)}>
					<MochiPicture className="w-5.5 md:w-5.5" />
				</span>
			</MochiAgentContext>
		);
	};
const PICTURES: Record<MochiAgent, IconComponent> = {
	general: pictureOf("general"),
	interviews: pictureOf("interviews"),
	connections: pictureOf("connections"),
};

/** The clock above the conversation: earlier chats, and a new one. */
export function PastChats({
	chats,
	current,
	onOpen,
	onNew,
}: {
	/** Newest first. Undefined while they load. */
	chats: PastChat[] | undefined;
	/** The chat that is open. */
	current?: string;
	onOpen: (chat: PastChat) => void;
	onNew: () => void;
}) {
	const icons = useIcons();
	const Clock = icons.clock;
	const at = chats?.findIndex(({ chatId }) => chatId === current) ?? -1;
	return (
		<DropdownMenu>
			<DropdownTrigger
				render={
					<Button
						variant="ghost"
						size="icon"
						aria-label="Past chats"
						className="max-md:size-11 max-md:[&_svg]:size-5.5!"
					>
						<Clock size={20} className="size-5!" />
					</Button>
				}
			/>
			<DropdownContent
				align="end"
				className="w-72 max-w-[calc(100vw-2rem)]"
				checkedIndex={at < 0 ? undefined : at + 1}
			>
				<MenuItem
					index={0}
					icon={icons.plus}
					label="New chat"
					onSelect={onNew}
				/>
				<DropdownSeparator />
				<DropdownLabel>
					{!chats
						? "Loading past chats…"
						: chats.length
							? "Past chats"
							: "No past chats yet"}
				</DropdownLabel>
				{chats?.map((chat, index) => (
					<MenuItem
						key={chat.chatId}
						index={index + 1}
						icon={PICTURES[chat.agent ?? "general"]}
						label={chat.title}
						checked={index === at}
						onSelect={() => onOpen(chat)}
					/>
				))}
			</DropdownContent>
		</DropdownMenu>
	);
}
