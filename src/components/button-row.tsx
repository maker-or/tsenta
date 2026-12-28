import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The buttons that end a step: the way out first, the main one last. In a row, the way
 * out is on the left, its words in line with the text above, and the rest on the right.
 * Three don't fit on a phone or in the side panel: there the main one gets a full line of
 * its own, under the other two.
 */
export function ButtonRow({
	children,
	three = false,
}: {
	children: ReactNode;
	three?: boolean;
}) {
	return (
		<div className="@container">
			<div
				className={cn(
					"flex gap-2 [&>:first-child]:mr-auto [&>:first-child]:-ml-4",
					three &&
						"@max-[420px]:grid @max-[420px]:grid-cols-2 @max-[420px]:[&>:first-child]:mx-0 @max-[420px]:[&>:last-child]:col-span-2",
				)}
			>
				{children}
			</div>
		</div>
	);
}
