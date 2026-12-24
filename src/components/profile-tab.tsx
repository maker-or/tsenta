import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useDashboard } from "@/components/dashboard-data";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { spring } from "@/lib/springs";
import { cn } from "@/lib/utils";

const PROFILE_AVATAR_URL = "/son.jpg";

/** Centered profile view showing the user's avatar, name, email, and sign-out action. */
export function ProfileTab({ onBack }: { onBack: () => void }) {
	const { size } = useSizeContext();
	const reduced = useReducedMotion();
	const { email, signOut } = useSession();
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
		<motion.section
			key="Profile"
			aria-labelledby="profile-heading"
			initial={{ opacity: 0, y: reduced ? 0 : 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.moderate}
			className="flex min-h-[60svh] flex-col items-center justify-center gap-3 px-6 py-16 text-center"
		>
			<div className="mb-1 flex size-28 items-center justify-center overflow-hidden rounded-full bg-surface-3 text-foreground ring-1 ring-black/[0.08] sm:size-32 dark:ring-white/[0.12]">
				{avatarFailed ? (
					<span
						aria-hidden="true"
						className={typeClass("title", size)}
						style={{ fontVariationSettings: fontWeights.semibold }}
					>
						{initial}
					</span>
				) : (
					<img
						ref={imgRef}
						src={PROFILE_AVATAR_URL}
						alt={`${displayName}'s profile`}
						className="size-full select-none object-cover object-top"
						onError={() => setAvatarFailed(true)}
					/>
				)}
			</div>

			<div className="flex flex-col items-center gap-1">
				<h1
					id="profile-heading"
					className={cn(typeClass("title", size), "text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{displayName}
				</h1>
				<p
					className={cn(
						typeClass("body", size),
						"max-w-[320px] select-all break-all text-muted-foreground",
					)}
				>
					{email}
				</p>
			</div>

			<div className="mt-3 flex flex-wrap items-center justify-center gap-2">
				<Button variant="destructive" onClick={signOut}>
					Sign out
				</Button>
				<Button variant="secondary" onClick={onBack}>
					Back to Dashboard
				</Button>
			</div>
		</motion.section>
	);
}
