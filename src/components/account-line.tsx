import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

export function AccountLine() {
	const { size } = useSizeContext();
	const { email, signOut } = useSession();
	return (
		<div
			className={cn(
				typeClass("caption", size),
				"flex items-center justify-center gap-2 text-muted-foreground",
			)}
		>
			<span className="min-w-0 truncate">{email}</span>
			<Button variant="ghost" size="compact" onClick={signOut}>
				Sign out
			</Button>
		</div>
	);
}
