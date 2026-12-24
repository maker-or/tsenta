import type { SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
	/** Rendered box in px, set as both width and height. Defaults to 24. */
	size?: number | string;
};

// Ours: Keyline has no brand icons. Drawn like the rest of its duotone set.
export function LinkedIn({ size = 24, ...props }: IconProps) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			width={size}
			height={size}
			fill="none"
			stroke="currentColor"
			strokeWidth={2}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
			{...props}
		>
			<rect
				x="1.5"
				y="1.5"
				width="21"
				height="21"
				rx="5.5"
				fill="currentColor"
				fillOpacity="0.4"
				stroke="none"
			/>
			<circle cx="7" cy="7.25" r="1.4" fill="currentColor" stroke="none" />
			<path d="M7 11V17" />
			<path d="M11.5 17V11" />
			<path d="M11.5 13.75C11.5 12.2312 12.7312 11 14.25 11C15.7688 11 17 12.2312 17 13.75V17" />
		</svg>
	);
}
