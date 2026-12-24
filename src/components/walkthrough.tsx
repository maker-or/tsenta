import { useLocation, useNavigate } from "@tanstack/react-router";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { CoachMarks, HOME_TOUR_STEPS } from "@/components/coach-marks";
import { useSession } from "@/components/session";

interface Walkthrough {
	open: boolean;
	/** Opens the walkthrough, returning to the dashboard first if needed. */
	start: () => void;
}

const WalkthroughContext = createContext<Walkthrough | null>(null);

export function useWalkthrough(): Walkthrough {
	const value = useContext(WalkthroughContext);
	if (!value) throw new Error("useWalkthrough needs a WalkthroughProvider");
	return value;
}

/** Auto-opens the walkthrough once for new users and lets the menu replay it. */
export function WalkthroughProvider({ children }: { children: ReactNode }) {
	const { tourSeen, markTourSeen } = useSession();
	const navigate = useNavigate();
	const pathname = useLocation({ select: (loc) => loc.pathname });
	const hasTab = useLocation({
		select: (loc) => {
			const search = loc.search as { tab?: unknown } | undefined;
			return Boolean(search?.tab);
		},
	});
	const onDashboard = pathname === "/" && !hasTab;

	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);
	const autoStartedRef = useRef(false);

	// Auto-open once for users who have not finished or dismissed the tour yet.
	useEffect(() => {
		if (tourSeen || !onDashboard || autoStartedRef.current) return;
		const timer = window.setTimeout(() => {
			if (autoStartedRef.current) return;
			autoStartedRef.current = true;
			setOpen(true);
		}, 600);
		return () => window.clearTimeout(timer);
	}, [tourSeen, onDashboard]);

	// Wait until navigation back to the dashboard settles, then open.
	useEffect(() => {
		if (!pending || !onDashboard) return;
		const timer = window.setTimeout(() => {
			setPending(false);
			setOpen(true);
		}, 180);
		return () => window.clearTimeout(timer);
	}, [pending, onDashboard]);

	const start = useCallback(() => {
		autoStartedRef.current = true;
		if (onDashboard) {
			setPending(true);
			return;
		}
		setPending(true);
		void navigate({ to: "/", search: {} });
	}, [navigate, onDashboard]);

	const handleClose = useCallback(() => {
		setOpen(false);
		if (!tourSeen) {
			void markTourSeen().catch(() => {});
		}
	}, [tourSeen, markTourSeen]);

	const value = useMemo<Walkthrough>(() => ({ open, start }), [open, start]);

	return (
		<WalkthroughContext value={value}>
			{children}
			<CoachMarks open={open} steps={HOME_TOUR_STEPS} onClose={handleClose} />
		</WalkthroughContext>
	);
}
