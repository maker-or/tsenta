// Keyline duotone icons (https://keylineicons.com) for every slot the
// components look up (see icon-context). Set once in fluid-root.tsx.
// The drawings are our own files in src/components/icons/duotone/. To add one:
//   bunx --bun shadcn@latest add @keyline/duotone/<name>
// `rectangle-horizontal` is left out: Keyline has no plain rectangle and nothing
// here uses that slot, so it falls back to Lucide.
import type { ComponentType, SVGProps } from "react";

import { ChevronRight as ChevronRightIcon } from "@/components/icons/duotone/chevron-right";
import { ChevronDown as ChevronDownIcon } from "@/components/icons/duotone/chevron-down";
import { X as XIcon } from "@/components/icons/duotone/x";
import { Copy as CopyIcon } from "@/components/icons/duotone/copy";
import { Menu as MenuIcon } from "@/components/icons/duotone/menu";
import { Dot as DotIcon } from "@/components/icons/duotone/dot";
import { Monitor as MonitorIcon } from "@/components/icons/duotone/monitor";
import { Sun as SunIcon } from "@/components/icons/duotone/sun";
import { Moon as MoonIcon } from "@/components/icons/duotone/moon";
import { Circle as CircleIcon } from "@/components/icons/duotone/circle";
import { Square as SquareIcon } from "@/components/icons/duotone/square";
import { LibraryBig as LibraryBigIcon } from "@/components/icons/duotone/library-big";
import { Clock as ClockIcon } from "@/components/icons/duotone/clock";
import { Star as StarIcon } from "@/components/icons/duotone/star";
import { Settings as SettingsIcon } from "@/components/icons/duotone/settings";
import { Plus as PlusIcon } from "@/components/icons/duotone/plus";
import { ArrowLeft as ArrowLeftIcon } from "@/components/icons/duotone/arrow-left";
import { ArrowRight as ArrowRightIcon } from "@/components/icons/duotone/arrow-right";
import { ArrowUp as ArrowUpIcon } from "@/components/icons/duotone/arrow-up";
import { ArrowDown as ArrowDownIcon } from "@/components/icons/duotone/arrow-down";
import { Search as SearchIcon } from "@/components/icons/duotone/search";
import { Loader as LoaderIcon } from "@/components/icons/duotone/loader";
import { Users as UsersIcon } from "@/components/icons/duotone/users";
import { Lock as LockIcon } from "@/components/icons/duotone/lock";
import { Mail as MailIcon } from "@/components/icons/duotone/mail";
import { Bell as BellIcon } from "@/components/icons/duotone/bell";
import { Shield as ShieldIcon } from "@/components/icons/duotone/shield";
import { Palette as PaletteIcon } from "@/components/icons/duotone/palette";
import { Lightbulb as LightbulbIcon } from "@/components/icons/duotone/lightbulb";
import { Rocket as RocketIcon } from "@/components/icons/duotone/rocket";
import { Heart as HeartIcon } from "@/components/icons/duotone/heart";
import { Paintbrush as PaintbrushIcon } from "@/components/icons/duotone/paintbrush";
import { Brain as BrainIcon } from "@/components/icons/duotone/brain";
import { Globe as GlobeIcon } from "@/components/icons/duotone/globe";
import { CircleUser as CircleUserIcon } from "@/components/icons/duotone/circle-user";
import { Image as ImageIcon } from "@/components/icons/duotone/image";
import { Link as LinkIcon } from "@/components/icons/duotone/link";
import { ArrowLeftRight as SwapDrawing } from "@/components/icons/duotone/arrow-left-right";
import { LinkedIn as LinkedInDrawing } from "@/components/icons/duotone/linkedin";
import { Check as CheckIcon } from "@/components/icons/duotone/check";
import { RotateCcw as RotateCcwIcon } from "@/components/icons/duotone/rotate-ccw";
import { Play as PlayIcon } from "@/components/icons/duotone/play";
import { Pause as PauseIcon } from "@/components/icons/duotone/pause";
import { Pipette as PipetteIcon } from "@/components/icons/duotone/pipette";
import { Home as HomeIcon } from "@/components/icons/duotone/home";
import { MessageLines as MessageLinesIcon } from "@/components/icons/duotone/message-lines";
import { Inbox as InboxIcon } from "@/components/icons/duotone/inbox";
import { Pen as PenIcon } from "@/components/icons/duotone/pen";
import { Scaling as ScalingIcon } from "@/components/icons/duotone/scaling";
import { SkipForward as SkipForwardIcon } from "@/components/icons/duotone/skip-forward";
import { CornerDownRight as CornerDownRightIcon } from "@/components/icons/duotone/corner-down-right";
import { CornerDownLeft as CornerDownLeftIcon } from "@/components/icons/duotone/corner-down-left";
import { PanelLeft as PanelLeftIcon } from "@/components/icons/duotone/panel-left";
import { PanelRight as PanelRightIcon } from "@/components/icons/duotone/panel-right";
import { ChevronsUpDown as ChevronsUpDownIcon } from "@/components/icons/duotone/chevrons-up-down";
import { MoreHorizontal as MoreHorizontalIcon } from "@/components/icons/duotone/more-horizontal";
import { MoreVertical as MoreVerticalIcon } from "@/components/icons/duotone/more-vertical";
import { Calendar as CalendarIcon } from "@/components/icons/duotone/calendar";
import { Folder as FolderIcon } from "@/components/icons/duotone/folder";
import { SlidersHorizontal as SlidersHorizontalIcon } from "@/components/icons/duotone/sliders-horizontal";
import { Info as InfoIcon } from "@/components/icons/duotone/info";
import { CircleAlert as CircleAlertIcon } from "@/components/icons/duotone/circle-alert";
import { File as FileIcon } from "@/components/icons/duotone/file";
import { Minus as MinusIcon } from "@/components/icons/duotone/minus";
import { Maximize as MaximizeIcon } from "@/components/icons/duotone/maximize";
import { Minimize as MinimizeIcon } from "@/components/icons/duotone/minimize";
import { GripVertical as GripVerticalIcon } from "@/components/icons/duotone/grip-vertical";
import { Tag as TagIcon } from "@/components/icons/duotone/tag";
import { Filter as FilterIcon } from "@/components/icons/duotone/filter";
import { MapPin as MapPinDrawing } from "@/components/icons/duotone/map-pin";
import { SignalHigh as SignalHighDrawing } from "@/components/icons/duotone/signal-high";
import type { IconComponent, IconName } from "@/lib/icon-context";

type Drawing = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;

// Keyline is drawn for a 2px line and breaks up when it is thinner, so the
// lighter widths Fluid components ask for are ignored. The width goes in `style`
// because those components also set it through a class.
const LINE = { strokeWidth: 2 };

function keyline(Drawing: Drawing): IconComponent {
	return function KeylineIcon({ size = 24, className }) {
		return <Drawing size={size} className={className} style={LINE} />;
	};
}

/** Fluid has no slot for these, so they are imported by name. */
export const LinkedInIcon = keyline(LinkedInDrawing);
export const SwapIcon = keyline(SwapDrawing);
export const PlaceIcon = keyline(MapPinDrawing);
export const LevelIcon = keyline(SignalHighDrawing);

export const keylineIcons: Record<
	Exclude<IconName, "rectangle-horizontal">,
	IconComponent
> = {
	"chevron-right": keyline(ChevronRightIcon),
	"chevron-down": keyline(ChevronDownIcon),
	"x": keyline(XIcon),
	"copy": keyline(CopyIcon),
	"menu": keyline(MenuIcon),
	"dot": keyline(DotIcon),
	"monitor": keyline(MonitorIcon),
	"sun": keyline(SunIcon),
	"moon": keyline(MoonIcon),
	"circle": keyline(CircleIcon),
	"square": keyline(SquareIcon),
	"square-library": keyline(LibraryBigIcon),
	"clock": keyline(ClockIcon),
	"star": keyline(StarIcon),
	"settings": keyline(SettingsIcon),
	"plus": keyline(PlusIcon),
	"arrow-left": keyline(ArrowLeftIcon),
	"arrow-right": keyline(ArrowRightIcon),
	"arrow-up": keyline(ArrowUpIcon),
	"arrow-down": keyline(ArrowDownIcon),
	"search": keyline(SearchIcon),
	"loader": keyline(LoaderIcon),
	"users": keyline(UsersIcon),
	"lock": keyline(LockIcon),
	"mail": keyline(MailIcon),
	"bell": keyline(BellIcon),
	"shield": keyline(ShieldIcon),
	"palette": keyline(PaletteIcon),
	"lightbulb": keyline(LightbulbIcon),
	"rocket": keyline(RocketIcon),
	"heart": keyline(HeartIcon),
	"paintbrush": keyline(PaintbrushIcon),
	"brain": keyline(BrainIcon),
	"globe": keyline(GlobeIcon),
	"user": keyline(CircleUserIcon),
	"image": keyline(ImageIcon),
	"link": keyline(LinkIcon),
	"check": keyline(CheckIcon),
	"rotate-ccw": keyline(RotateCcwIcon),
	"play": keyline(PlayIcon),
	"pause": keyline(PauseIcon),
	"pipette": keyline(PipetteIcon),
	"home": keyline(HomeIcon),
	"message-circle": keyline(MessageLinesIcon),
	"inbox": keyline(InboxIcon),
	"pencil": keyline(PenIcon),
	"scaling": keyline(ScalingIcon),
	"skip-forward": keyline(SkipForwardIcon),
	"corner-down-right": keyline(CornerDownRightIcon),
	"corner-down-left": keyline(CornerDownLeftIcon),
	"panel-left": keyline(PanelLeftIcon),
	"panel-right": keyline(PanelRightIcon),
	"chevrons-up-down": keyline(ChevronsUpDownIcon),
	"more-horizontal": keyline(MoreHorizontalIcon),
	"more-vertical": keyline(MoreVerticalIcon),
	"calendar": keyline(CalendarIcon),
	"folder": keyline(FolderIcon),
	"sliders-horizontal": keyline(SlidersHorizontalIcon),
	"info": keyline(InfoIcon),
	"circle-alert": keyline(CircleAlertIcon),
	"file": keyline(FileIcon),
	"minus": keyline(MinusIcon),
	"maximize": keyline(MaximizeIcon),
	"minimize": keyline(MinimizeIcon),
	"grip-vertical": keyline(GripVerticalIcon),
	"tag": keyline(TagIcon),
	"filter": keyline(FilterIcon),
};
