import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useDashboard } from "@/components/dashboard-data";
import { useSession } from "@/components/session";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

const PROFILE_AVATAR_URL = "/son.jpg";

/** The user's avatar and name pinned at the bottom of the sidebar, linking to Profile. */
export function SidebarProfile({ isActive }: { isActive: boolean }) {
	const { size } = useSizeContext();
	const { email } = useSession();
	const { firstName } = useDashboard();
	const [avatarFailed, setAvatarFailed] = useState(false);
	const imgRef = useRef<HTMLImageElement | null>(null);

	useEffect(() => {
		const img = imgRef.current;
		if (img?.complete && img.naturalWidth === 0) {
			setAvatarFailed(true);
		}
	}, []);

	const displayName =
		firstName.status === "ready" && firstName.data
			? firstName.data
			: (email.split("@")[0] ?? "Profile");
	const initial = (displayName.trim()[0] ?? email[0] ?? "P").toUpperCase();

	return (
		<Link
			to="/"
			search={{ tab: "Profile" }}
			aria-current={isActive ? "page" : undefined}
			className={cn(
				"flex w-full min-w-0 items-center gap-2.5 rounded-full border border-black/[0.06] bg-accent/50 p-1.5 pr-3.5 outline-none transition-colors duration-80 hover:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] active:bg-active dark:border-white/[0.08]",
				isActive && "bg-active",
			)}
		>
			<span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3 text-foreground ring-1 ring-black/[0.08] dark:ring-white/[0.12]">
				{avatarFailed ? (
					<span
						aria-hidden="true"
						className={typeClass("caption", size)}
						style={{ fontVariationSettings: fontWeights.semibold }}
					>
						{initial}
					</span>
				) : (
					<img
						ref={imgRef}
						src={PROFILE_AVATAR_URL}
						alt={`${displayName}'s profile`}
						className="size-full object-cover object-top"
						onError={() => setAvatarFailed(true)}
					/>
				)}
			</span>

			<span
				className={cn(typeClass("caption", size), "truncate text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				{displayName}
			</span>
		</Link>
	);
}
