import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useIcons } from "@/lib/icon-context";

/** The box on the home page. What they write there starts a chat with Mochi. */
export function JobSearchComposer({
	onSubmit,
}: {
	onSubmit?: (prompt: string) => void;
}) {
	const icons = useIcons();
	const ArrowUpIcon = icons["arrow-up"];
	const [value, setValue] = useState("");
	const prompt = value.trim();

	function submit() {
		if (prompt) onSubmit?.(prompt);
	}

	return (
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
				placeholder="What job are you looking for?"
				aria-label="What job are you looking for?"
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
}
