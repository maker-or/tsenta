import { Button } from "@/components/ui/button";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

export function LoadError({
	message,
	action = "Try again",
	onRetry,
}: {
	message: string;
	action?: string;
	onRetry: () => void;
}) {
	const { size } = useSizeContext();
	return (
		<div role="alert" className="flex flex-col items-start gap-2 py-2">
			<p className={cn(typeClass("body", size), "text-muted-foreground")}>
				{message}
			</p>
			<Button variant="secondary" size="compact" onClick={onRetry}>
				{action}
			</Button>
		</div>
	);
}
