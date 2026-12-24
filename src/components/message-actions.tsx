import { useEffect, useRef, useState } from "react";
import { OWN_HOVER } from "@/components/chat-row";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { type IconComponent, useIcons } from "@/lib/icon-context";
import { cn } from "@/lib/utils";

const RESULT_MS = 1800;

function Action({
	icon: Icon,
	label,
	result,
	onClick,
}: {
	icon: IconComponent;
	label: string;
	/** What just happened, shown in place of the label. */
	result?: string;
	onClick: () => void;
}) {
	return (
		<Tooltip
			content={result ?? label}
			side="bottom"
			forceOpen={result ? true : undefined}
		>
			<Button
				type="button"
				variant="ghost"
				size="icon-compact"
				aria-label={label}
				className={cn(OWN_HOVER, "max-md:size-9")}
				onClick={onClick}
			>
				<Icon size={14} strokeWidth={2} />
			</Button>
		</Tooltip>
	);
}

function CopyAction({ text }: { text: string }) {
	const icons = useIcons();
	const [result, setResult] = useState<"Copied" | "Couldn't copy">();
	const timer = useRef<number>(undefined);
	useEffect(() => () => window.clearTimeout(timer.current), []);

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			setResult("Copied");
		} catch {
			setResult("Couldn't copy");
		}
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(() => setResult(undefined), RESULT_MS);
	}

	return (
		<>
			<Action
				icon={result === "Copied" ? icons.check : icons.copy}
				label="Copy"
				result={result}
				onClick={copy}
			/>
			<output className="sr-only">{result}</output>
		</>
	);
}

/**
 * The buttons under a message. A chat's history can't be changed, so asking
 * again sends a new message.
 */
export function MessageActions({
	text,
	onAskAgain,
}: {
	text: string;
	onAskAgain?: () => void;
}) {
	const icons = useIcons();
	return (
		<>
			<CopyAction text={text} />
			{onAskAgain && (
				<Action
					icon={icons["rotate-ccw"]}
					label="Ask again"
					onClick={onAskAgain}
				/>
			)}
		</>
	);
}
