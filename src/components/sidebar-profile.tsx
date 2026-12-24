import { Link } from "@tanstack/react-router";
import { useSession } from "@/components/session";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

/** The user's initial and email pinned at the bottom of the sidebar, linking to Profile. */
export function SidebarProfile({
	isActive,
	onClick,
}: {
	isActive: boolean;
	onClick?: () => void;
}) {
	const { size } = useSizeContext();
	const { email } = useSession();
	const initial = (email.trim()[0] ?? "P").toUpperCase();

	return (
		<Link
			to="/"
			search={{ tab: "Profile" }}
			onClick={onClick}
			aria-current={isActive ? "page" : undefined}
			className={cn(
				"flex w-full min-w-0 items-center gap-2.5 rounded-full border border-black/[0.06] bg-accent/50 p-1.5 pr-3.5 outline-none transition-colors duration-80 hover:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] active:bg-active dark:border-white/[0.08]",
				isActive && "bg-active",
			)}
		>
			<span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3 text-foreground ring-1 ring-black/[0.08] dark:ring-white/[0.12]">
				<span
					aria-hidden="true"
					className={typeClass("caption", size)}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{initial}
				</span>
			</span>

			<span
				className={cn(typeClass("caption", size), "truncate text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
				title={email}
			>
				{email}
			</span>
		</Link>
	);
}
