import { Button } from "@/components/ui/button";
import {
	DropdownContent,
	DropdownLabel,
	DropdownMenu,
	DropdownSeparator,
	DropdownTrigger,
} from "@/components/ui/dropdown";
import { MenuItem } from "@/components/ui/menu-item";
import { useIcons } from "@/lib/icon-context";

export type PastChat = { chatId: string; title: string };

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
	onOpen: (chatId: string) => void;
	onNew: () => void;
}) {
	const icons = useIcons();
	const Clock = icons.clock;
	const at = chats?.findIndex(({ chatId }) => chatId === current) ?? -1;
	return (
		<DropdownMenu>
			<DropdownTrigger
				render={
					<Button variant="ghost" size="icon" aria-label="Past chats">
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
				{chats?.map(({ chatId, title }, index) => (
					<MenuItem
						key={chatId}
						index={index + 1}
						label={title}
						checked={index === at}
						onSelect={() => onOpen(chatId)}
					/>
				))}
			</DropdownContent>
		</DropdownMenu>
	);
}
