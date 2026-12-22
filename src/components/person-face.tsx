/** The person's face, drawn in the color of the text around it. */
export function PersonFace({ className }: { className?: string }) {
	return (
		<svg
			viewBox="10 10 108 108"
			className={className}
			fill="none"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<g fill="#dbe6ff" stroke="currentColor" strokeWidth="7">
				<path d="M31 58c-7-4-14-1-14 7 0 9 2 18 8 19 4 1 7-1 8-4M97 60c7-4 14 0 13 8-1 9-3 17-9 18-4 1-7-2-7-5" />
				<path d="M32 40c-2 20-5 42-4 58 1 10 8 13 18 14 13 1 27 1 38-1 9-1 13-5 13-14 1-18 1-38-2-56Z" />
			</g>
			<path
				fill="currentColor"
				d="M27 66c-3-14-6-28-3-39 3-9 13-12 25-13 14-2 27-1 38 1 12 3 18 11 17 23 0 10-3 19-5 28l-5-1c-1-9-2-17-5-24-13 2-29-4-42-1-9 3-12 13-14 26Z"
			/>
			<g stroke="currentColor" strokeWidth="7">
				<path d="M65 54c-2 10-5 20-5 28 0 7 6 7 9 3l6-8M58 98l11-1" />
			</g>
			<g fill="currentColor">
				<circle cx="46" cy="65" r="4.500" />
				<circle cx="82" cy="66" r="4.500" />
			</g>
		</svg>
	);
}
