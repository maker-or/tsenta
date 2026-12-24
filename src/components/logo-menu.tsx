import type { Mode } from "@/components/session";
import { TsentaLogo } from "@/components/tsenta-logo";
import {
	DropdownContent,
	DropdownMenu,
	DropdownSeparator,
	DropdownTrigger,
} from "@/components/ui/dropdown";
import { MenuItem } from "@/components/ui/menu-item";
import { useSidebar } from "@/components/ui/sidebar";
import { useIcons } from "@/lib/icon-context";

/** How far today's brief is. "none" also when it couldn't be made. */
export type BriefState = "none" | "making" | "ready";

const BRIEF_LABEL: Record<BriefState, string> = {
	none: "Start brief",
	making: "Making your brief",
	ready: "Open brief",
};

const MODES = [
	{ value: "live", label: "Live data" },
	{ value: "sandbox", label: "Dummy data" },
] as const satisfies readonly { value: Mode; label: string }[];

/** The logo in the sidebar, and what it opens. */
export function LogoMenu({
	brief,
	onBrief,
	onTour,
	onComponents,
	mode,
	onMode,
}: {
	/** Undefined until it is known. */
	brief: BriefState | undefined;
	onBrief: () => void;
	onTour: () => void;
	onComponents: () => void;
	mode: Mode;
	onMode: (mode: Mode) => void;
}) {
	const icons = useIcons();
	const { setOpenMobile } = useSidebar();
	/** Both show on the dashboard, which a phone has behind the drawer. */
	const onDashboard = (show: () => void) => () => {
		setOpenMobile(false);
		show();
	};
	return (
		<DropdownMenu>
			<DropdownTrigger
				data-tour="logo"
				aria-label="Tsenta menu"
				className="-mx-2 cursor-pointer self-start rounded-full px-2 outline-none transition-colors duration-80 hover:bg-hover focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] active:bg-active data-[popup-open]:bg-active"
			>
				<TsentaLogo className="h-11 max-md:h-12" />
			</DropdownTrigger>
			<DropdownContent
				className="w-60"
				checkedIndex={2 + MODES.findIndex(({ value }) => value === mode)}
			>
				<MenuItem
					index={0}
					icon={icons.sun}
					label={BRIEF_LABEL[brief ?? "ready"]}
					disabled={brief === undefined || brief === "making"}
					onSelect={onDashboard(onBrief)}
				/>
				<MenuItem
					index={1}
					icon={icons.info}
					label="Take a tour"
					onSelect={onDashboard(onTour)}
				/>
				<DropdownSeparator />
				{MODES.map(({ value, label }, at) => (
					<MenuItem
						key={value}
						index={at + 2}
						label={label}
						checked={value === mode}
						onSelect={() => {
							if (value !== mode) onMode(value);
						}}
					/>
				))}
				<DropdownSeparator />
				<MenuItem
					index={2 + MODES.length}
					icon={icons["square-library"]}
					label="Components"
					onSelect={onComponents}
				/>
			</DropdownContent>
		</DropdownMenu>
	);
}
