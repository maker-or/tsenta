import { useEffect, useState } from "react";
import { useDashboard } from "@/components/dashboard-data";
import { FIRST_NAME_KEY, useSession } from "@/components/session";

const NAME_WAIT_MS = 1500;

function rememberedName(key: string) {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

/**
 * The person's first name, null when there is none to use, undefined while it
 * is worth waiting for. It settles once, so a message never rewrites itself.
 */
export function useFirstName() {
	const { firstName } = useDashboard();
	// The dummy person has another name.
	const key = FIRST_NAME_KEY[useSession().mode];
	const loaded = firstName.status === "ready" ? firstName.data : null;
	const loading = firstName.status === "loading";
	const [name, setName] = useState<string | null | undefined>(
		() => rememberedName(key) ?? undefined,
	);

	useEffect(() => {
		if (!loaded) return;
		try {
			window.localStorage.setItem(key, loaded);
		} catch {
			// Storage can be unavailable (private mode): it loads again next time.
		}
	}, [loaded, key]);

	useEffect(() => {
		if (name !== undefined) return;
		if (!loading) {
			setName(loaded);
			return;
		}
		const timer = window.setTimeout(() => setName(null), NAME_WAIT_MS);
		return () => window.clearTimeout(timer);
	}, [name, loaded, loading]);

	return name;
}
