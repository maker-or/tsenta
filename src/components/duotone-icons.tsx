import type { ReactNode } from "react";
import type { IconComponent, IconName } from "@/lib/icon-context";
import { fluidIcons } from "@/lib/icons-fluid";
import { useShape } from "@/lib/shape-context";

function makeDuotoneIcon(
	renderByShape: (variant: string) => {
		fill: ReactNode;
		stroke: ReactNode;
	},
): IconComponent {
	return function DuotoneFluidIcon({
		size = 24,
		strokeWidth = 1.5,
		className,
	}) {
		const { variant } = useShape();
		const { fill, stroke } = renderByShape(variant);
		const isSharp = variant === "sharp";

		return (
			<svg
				viewBox="0 0 24 24"
				width={size}
				height={size}
				fill="none"
				stroke="currentColor"
				strokeWidth={strokeWidth}
				strokeLinecap={isSharp ? "butt" : "round"}
				strokeLinejoin={isSharp ? "miter" : "round"}
				strokeMiterlimit={isSharp ? 1.5 : undefined}
				aria-hidden="true"
				className={className}
				style={{ ["--sw" as string]: `${strokeWidth}px` }}
			>
				<g fill="currentColor" fillOpacity={0.2} stroke="none">
					{fill}
				</g>
				{stroke}
			</svg>
		);
	};
}

const HomeDuotone = makeDuotoneIcon((variant) => {
	const d =
		variant === "sharp"
			? "M3 10.5L12 3L21 10.5L21 21L3 21Z"
			: variant === "rounded"
				? "M3 10.5L12 3l9 7.5V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"
				: "M3 10.5L12 3L21 10.5L21 16.5A4.5 4.5 0 0 1 16.5 21L7.5 21A4.5 4.5 0 0 1 3 16.5Z";
	return {
		fill: <path d={d} />,
		stroke: <path d={d} />,
	};
});

const SearchDuotone = makeDuotoneIcon((variant) => {
	const handle =
		variant === "sharp"
			? "M16 16L21.53 21.53"
			: variant === "rounded"
				? "M16 16l5 5"
				: "M16 16L21 21";
	return {
		fill: <circle cx="11" cy="11" r="7" />,
		stroke: (
			<>
				<circle cx="11" cy="11" r="7" />
				<path d={handle} />
			</>
		),
	};
});

const RocketDuotone = makeDuotoneIcon((variant) => {
	const body =
		"M4.85 15.58L16.23 4.19A4.65 4.65 0 0 1 20.95 3.05A4.65 4.65 0 0 1 19.81 7.77L8.42 19.15Z";

	if (variant === "sharp") {
		return {
			fill: <path d={body} />,
			stroke: (
				<>
					<path d={body} />
					<path d="M9.87 10.55L4.11 10.94L2.16 12.89L4.85 15.58" />
					<path d="M13.45 14.13L13.06 19.89L11.11 21.84L8.42 19.15" />
					<path d="M15.9 4.52L13.46 4.68L12.16 5.98L13.3 7.12" />
					<path d="M19.48 8.1L19.32 10.54L18.02 11.84L16.88 10.7" />
					<path d="M6.14 20.34L4.33 22.15M3.66 17.86L1.85 19.67" />
				</>
			),
		};
	}

	if (variant === "rounded") {
		return {
			fill: <path d={body} />,
			stroke: (
				<>
					<path d={body} />
					<path d="M9.87 10.55L4.484 10.915A1 1 0 0 0 3.845 11.205L2.867 12.183A1 1 0 0 0 2.867 13.597L4.85 15.58" />
					<path d="M13.45 14.13L13.085 19.516A1 1 0 0 1 12.795 20.155L11.817 21.133A1 1 0 0 1 10.403 21.133L8.42 19.15" />
					<path d="M15.9 4.52L13.836 4.655A1 1 0 0 0 13.194 4.946L12.81 5.33A0.919 0.919 0 0 0 13.431 6.899" />
					<path d="M19.48 8.1L19.345 10.164A1 1 0 0 1 19.054 10.806L18.67 11.19A0.919 0.919 0 0 1 17.101 10.569" />
					<path d="M5.61 20.87l-.75.75M3.13 18.39l-.75.75" />
				</>
			),
		};
	}

	return {
		fill: <path d={body} />,
		stroke: (
			<>
				<path d={body} />
				<path d="M9.87 10.55L4.671 10.902A1.5 1.5 0 0 0 3.713 11.337L3.22 11.829A1.5 1.5 0 0 0 3.22 13.95L4.85 15.58" />
				<path d="M13.45 14.13L13.098 19.329A1.5 1.5 0 0 1 12.663 20.287L12.171 20.779A1.5 1.5 0 0 1 10.05 20.779L8.42 19.15" />
				<path d="M15.9 4.52L14.024 4.643A1.5 1.5 0 0 0 13.032 5.108A1.19 1.19 0 0 0 13.346 7.061" />
				<path d="M19.48 8.1L19.357 9.976A1.5 1.5 0 0 1 18.892 10.968A1.19 1.19 0 0 1 16.939 10.654" />
				<path d="M5.61 20.87L4.86 21.62M3.13 18.39L2.38 19.14" />
			</>
		),
	};
});

const SquareLibraryDuotone = makeDuotoneIcon((variant) => {
	const rx = variant === "sharp" ? 0 : variant === "rounded" ? 1 : 1.5;
	return {
		fill: (
			<>
				<rect x="4.5" y="3.75" width="6" height="16.5" rx={rx} />
				<g transform="translate(0 1) rotate(-12.75 16.5 11.25)">
					<rect x="13.84" y="3.43" width="5.32" height="15.64" rx={rx} />
				</g>
			</>
		),
		stroke: (
			<>
				<rect x="4.5" y="3.75" width="6" height="16.5" rx={rx} />
				<path d="M4.5 7.31L10.5 7.31M4.5 16.69L10.5 16.69" />
				<g transform="translate(0 1) rotate(-12.75 16.5 11.25)">
					<rect x="13.84" y="3.43" width="5.32" height="15.64" rx={rx} />
					<path d="M13.84 6.99L19.16 6.99M13.84 15.51L19.16 15.51" />
				</g>
			</>
		),
	};
});

const UsersDuotone = makeDuotoneIcon((variant) => {
	if (variant === "sharp") {
		return {
			fill: (
				<>
					<circle cx="9" cy="7" r="4" />
					<path d="M3 21.75L3 15L15 15L15 21.75Z" />
				</>
			),
			stroke: (
				<>
					<circle cx="9" cy="7" r="4" />
					<path d="M3 21.75L3 15L15 15L15 21.75" />
					<path d="M15.26 3.013A4 4 0 0 1 15.26 10.997M16.75 15L21 15L21 21.75" />
				</>
			),
		};
	}

	if (variant === "rounded") {
		return {
			fill: (
				<>
					<circle cx="9" cy="7" r="4" />
					<path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2Z" />
				</>
			),
			stroke: (
				<>
					<circle cx="9" cy="7" r="4" />
					<path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
					<path d="M16 3.13A4 4 0 0 1 16 10.88M17.502 15.042A3 3 0 0 1 21 18L21 21" />
				</>
			),
		};
	}

	return {
		fill: (
			<>
				<circle cx="9" cy="7" r="4" />
				<path d="M3 21L3 20A5 5 0 0 1 8 15L10 15A5 5 0 0 1 15 20L15 21Z" />
			</>
		),
		stroke: (
			<>
				<circle cx="9" cy="7" r="4" />
				<path d="M3 21L3 20A5 5 0 0 1 8 15L10 15A5 5 0 0 1 15 20L15 21" />
				<path d="M16 3.13A4 4 0 0 1 16 10.88M17.5 15.01A3.25 3.25 0 0 1 21 18.25L21 21" />
			</>
		),
	};
});

const UserDuotone = makeDuotoneIcon((variant) => {
	const body =
		variant === "sharp"
			? "M20 21.75L20 15.5L4 15.5L4 21.75"
			: variant === "rounded"
				? "M20 21V19.5a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4V21"
				: "M19.941 20.997A4.75 4.75 0 0 0 15.25 15.5L8.75 15.5A4.75 4.75 0 0 0 4.059 20.997";

	return {
		fill: (
			<>
				<circle cx="12" cy="7.5" r="4.5" />
				<path d={`${body}Z`} />
			</>
		),
		stroke: (
			<>
				<path d={body} />
				<circle cx="12" cy="7.5" r="4.5" />
			</>
		),
	};
});

const MessageCircleDuotone = makeDuotoneIcon((variant) => {
	const d =
		variant === "rounded"
			? "M3 20l1.3-3.9C1.98 12.66 2.87 8.23 6.4 5.73c3.53-2.5 8.59-2.3 11.85.48 3.25 2.78 3.69 7.27 1.03 10.5-2.67 3.24-7.62 4.22-11.58 2.3L3 20"
			: "M3 20L4.3 16.1C1.98 12.66 2.87 8.23 6.4 5.73C9.93 3.23 14.99 3.43 18.25 6.21C21.5 8.99 21.94 13.48 19.28 16.71C16.61 19.95 11.66 20.93 7.7 19.01Z";
	return {
		fill: <path d={d} />,
		stroke: <path d={d} />,
	};
});

export const BriefcaseDuotone = makeDuotoneIcon((variant) => {
	const rx = variant === "sharp" ? 0 : variant === "rounded" ? 2.5 : 3.5;
	const handle =
		variant === "sharp"
			? "M8.5 7V3h7v4"
			: "M8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2";
	return {
		fill: <rect x="3" y="7" width="18" height="13" rx={rx} />,
		stroke: (
			<>
				<rect x="3" y="7" width="18" height="13" rx={rx} />
				<path d={handle} />
				<path d="M3 12.5h18" />
			</>
		),
	};
});

export const LevelDuotone = makeDuotoneIcon((variant) => {
	const rx = variant === "sharp" ? 0 : variant === "rounded" ? 1 : 1.5;
	const bars = (
		<>
			<rect x="3.5" y="13.5" width="4" height="6.5" rx={rx} />
			<rect x="10" y="9" width="4" height="11" rx={rx} />
			<rect x="16.5" y="4" width="4" height="16" rx={rx} />
		</>
	);
	return {
		fill: bars,
		stroke: bars,
	};
});

export const MapPinDuotone = makeDuotoneIcon((variant) => {
	const pin =
		variant === "sharp"
			? "M12 21.5L5 12.5V4h14v8.5Z"
			: "M12 21s-6.5-5.35-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.65 12 21 12 21Z";
	return {
		fill: <path d={pin} />,
		stroke: (
			<>
				<path d={pin} />
				<circle cx="12" cy="10.5" r="2.25" />
			</>
		),
	};
});

export const fluidDuotoneIcons: Record<IconName, IconComponent> = {
	...fluidIcons,
	home: HomeDuotone,
	search: SearchDuotone,
	rocket: RocketDuotone,
	"square-library": SquareLibraryDuotone,
	users: UsersDuotone,
	user: UserDuotone,
	"message-circle": MessageCircleDuotone,
};
