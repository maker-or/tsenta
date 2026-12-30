import { useState } from "react";
import { BubbleDots } from "@/components/chat-row";
import { PersonFace } from "@/components/person-face";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useIcons } from "@/lib/icon-context";

/** Something they could say next. */
export type Suggestion = { text: string; onPress: () => void };

/** The box on the home page. What they write there starts a chat with Mochi. */
export function JobSearchComposer({
	onSubmit,
	placeholder = "What job are you looking for?",
	suggestions = [],
}: {
	onSubmit?: (prompt: string) => void;
	placeholder?: string;
	/** Shown above the box. */
	suggestions?: Suggestion[];
}) {
	const icons = useIcons();
	const ArrowUpIcon = icons["arrow-up"];
	const [value, setValue] = useState("");
	const prompt = value.trim();

	function submit() {
		if (prompt) onSubmit?.(prompt);
	}

	const box = (
		<div className="flex flex-col rounded-[28px] border-2 border-neutral-400/70 p-3 transition-colors duration-80 focus-within:border-foreground/50 dark:border-neutral-600/70 dark:focus-within:border-neutral-400/80">
			<Textarea
				value={value}
				onChange={(event) => setValue(event.target.value)}
				onKeyDown={(event) => {
					if (
						event.key === "Enter" &&
						!event.shiftKey &&
						!event.nativeEvent.isComposing
					) {
						event.preventDefault();
						submit();
					}
				}}
				placeholder={placeholder}
				aria-label={placeholder}
				enterKeyHint="search"
				className="min-h-[64px] rounded-none border-0 px-2 pt-2 pb-0 text-lg leading-6 placeholder:text-muted-foreground/65 hover:bg-transparent"
			/>
			<Button
				size="icon"
				aria-label="Search matching roles"
				disabled={!prompt}
				onClick={submit}
				className="mt-2 h-9 w-[52px] shrink-0 self-end rounded-full"
			>
				<ArrowUpIcon size={16} strokeWidth={2} />
			</Button>
		</div>
	);
	if (!suggestions.length) return box;
	return (
		// Given a height, the suggestions are at its top and the box at its bottom.
		<div className="flex h-full flex-col gap-5">
			{/* What they are thinking of saying: one face, as in the chat, and a choice.
			    The bubble sits higher than the face, so its dots lead to it. */}
			<div className="flex items-end gap-2.5">
				<div className="relative mr-4 mb-6 min-w-0 flex-1 rounded-[26px] bg-(--bubble) px-2 py-1 [--bubble:#dbe6ff]">
					<BubbleDots />
					<ul className="relative divide-y divide-[#4169f5]/20">
						{suggestions.map(({ text, onPress }) => (
							<li key={text} className="py-1">
								<Button
									variant="ghost"
									onClick={onPress}
									className="w-full justify-start px-3 text-[#3156e0] hover:text-[#3156e0]"
								>
									{text}
								</Button>
							</li>
						))}
					</ul>
				</div>
				<PersonFace className="size-11 shrink-0 text-[#4169f5]" />
			</div>
			<div className="mt-auto">{box}</div>
		</div>
	);
}
