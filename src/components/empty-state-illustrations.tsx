const COS30 = 0.8660254;
const SIN30 = 0.5;

type Point3D = readonly [number, number, number];

function project(ox: number, oy: number, [x, y, z]: Point3D) {
	const px = ox + (x - y) * COS30;
	const py = oy + (x + y) * SIN30 - z;
	return [Number(px.toFixed(2)), Number(py.toFixed(2))] as const;
}

function poly(ox: number, oy: number, pts: readonly Point3D[]) {
	return pts
		.map((pt) => {
			const [px, py] = project(ox, oy, pt);
			return `${px},${py}`;
		})
		.join(" ");
}

/**
 * Minimal isometric open portfolio / dossier box.
 */
export function OpenFolioIllustration({ className }: { className?: string }) {
	const ox = 80;
	const oy = 78;

	const x0 = -24;
	const x1 = 24;
	const y0 = -18;
	const y1 = 18;
	const h = 9;
	const t = 2.2;

	const lidReachY = -12;
	const lidTopZ = 26;

	return (
		<svg
			viewBox="0 0 160 120"
			fill="none"
			aria-hidden="true"
			className={className}
		>
			{/* Propped-open lid */}
			<polygon
				points={poly(ox, oy, [
					[x0, y0, h],
					[x1, y0, h],
					[x1, y0 + lidReachY, h + lidTopZ],
					[x0, y0 + lidReachY, h + lidTopZ],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.68}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>

			{/* Lid side edge */}
			<polygon
				points={poly(ox, oy, [
					[x1, y0, h],
					[x1, y0 + 2, h],
					[x1, y0 + lidReachY + 2, h + lidTopZ],
					[x1, y0 + lidReachY, h + lidTopZ],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.55}
				strokeWidth={1.1}
				strokeLinejoin="round"
			/>

			{/* Empty interior bed */}
			<polygon
				points={poly(ox, oy, [
					[x0 + t, y0 + t, 2],
					[x1 - t, y0 + t, 2],
					[x1 - t, y1 - t, 2],
					[x0 + t, y1 - t, 2],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.22}
				strokeWidth={1}
				strokeLinejoin="round"
			/>

			{/* Interior back-left wall */}
			<polygon
				points={poly(ox, oy, [
					[x0 + t, y0 + t, 2],
					[x1 - t, y0 + t, 2],
					[x1 - t, y0 + t, h],
					[x0 + t, y0 + t, h],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.38}
				strokeWidth={1.05}
				strokeLinejoin="round"
			/>

			{/* Interior back-right wall */}
			<polygon
				points={poly(ox, oy, [
					[x0 + t, y0 + t, 2],
					[x0 + t, y1 - t, 2],
					[x0 + t, y1 - t, h],
					[x0 + t, y0 + t, h],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.34}
				strokeWidth={1.05}
				strokeLinejoin="round"
			/>

			{/* Front-left exterior wall */}
			<polygon
				points={poly(ox, oy, [
					[x0, y1, 0],
					[x1, y1, 0],
					[x1, y1, h],
					[x0, y1, h],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.68}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>

			{/* Front-right exterior wall */}
			<polygon
				points={poly(ox, oy, [
					[x1, y0, 0],
					[x1, y1, 0],
					[x1, y1, h],
					[x1, y0, h],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.68}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>

			{/* Top rim */}
			<polygon
				points={poly(ox, oy, [
					[x0, y0, h],
					[x1, y0, h],
					[x1, y1, h],
					[x0, y1, h],
					[x0, y1 - t, h],
					[x1 - t, y1 - t, h],
					[x1 - t, y0 + t, h],
					[x0 + t, y0 + t, h],
					[x0 + t, y1 - t, h],
					[x0, y1 - t, h],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.68}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>
		</svg>
	);
}

/**
 * Minimal isometric canvas with an unfinished dashed corner — matches OpenFolioIllustration.
 */
export function UnfinishedBlueprintIllustration({
	className,
}: {
	className?: string;
}) {
	const ox = 80;
	const oy = 76;

	const x0 = -25;
	const x1 = 25;
	const y0 = -18;
	const y1 = 18;
	const h = 6;

	return (
		<svg
			viewBox="0 0 160 120"
			fill="none"
			aria-hidden="true"
			className={className}
		>
			{/* Ground base slab */}
			<polygon
				points={poly(ox, oy, [
					[x0, y0, 0],
					[x1, y0, 0],
					[x1, y1, 0],
					[x0, y1, 0],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.22}
				strokeWidth={1}
				strokeLinejoin="round"
			/>

			{/* Solid front-left wall */}
			<polygon
				points={poly(ox, oy, [
					[x0, y1, 0],
					[6, y1, 0],
					[6, y1, h],
					[x0, y1, h],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.68}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>

			{/* Solid top-left deck */}
			<polygon
				points={poly(ox, oy, [
					[x0, y0, h],
					[6, y0, h],
					[6, y1, h],
					[x0, y1, h],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.68}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>

			{/* Placed card lines on the finished left half */}
			<polygon
				points={poly(ox, oy, [
					[-18, -10, h],
					[0, -10, h],
					[0, -2, h],
					[-18, -2, h],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.34}
				strokeWidth={1.05}
				strokeLinejoin="round"
			/>
			<polygon
				points={poly(ox, oy, [
					[-18, 4, h],
					[-2, 4, h],
					[-2, 11, h],
					[-18, 11, h],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.28}
				strokeWidth={1.05}
				strokeLinejoin="round"
			/>

			{/* Dashed outline for the unfinished right half */}
			<polygon
				points={poly(ox, oy, [
					[10, y0, h],
					[x1, y0, h],
					[x1, y1, h],
					[10, y1, h],
				])}
				fill="none"
				stroke="currentColor"
				strokeOpacity={0.42}
				strokeWidth={1.15}
				strokeDasharray="3 3"
				strokeLinejoin="round"
			/>

			{/* Floating piece ready to drop into place */}
			<polygon
				points={poly(ox, oy, [
					[12, -10, 26],
					[24, -10, 26],
					[24, 4, 26],
					[12, 4, 26],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.72}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>
			<polygon
				points={poly(ox, oy, [
					[12, 4, 21],
					[24, 4, 21],
					[24, 4, 26],
					[12, 4, 26],
				])}
				fill="var(--surface-1)"
				stroke="currentColor"
				strokeOpacity={0.62}
				strokeWidth={1.1}
				strokeLinejoin="round"
			/>
			<polygon
				points={poly(ox, oy, [
					[24, -10, 21],
					[24, 4, 21],
					[24, 4, 26],
					[24, -10, 26],
				])}
				fill="var(--surface-2)"
				stroke="currentColor"
				strokeOpacity={0.62}
				strokeWidth={1.1}
				strokeLinejoin="round"
			/>

			{/* Subtle guide lines dropping from floating piece to slot */}
			<polyline
				points={poly(ox, oy, [
					[12, 4, h + 1],
					[12, 4, 19],
				])}
				stroke="currentColor"
				strokeOpacity={0.28}
				strokeWidth={1}
				strokeDasharray="2 3"
			/>
			<polyline
				points={poly(ox, oy, [
					[24, 4, h + 1],
					[24, 4, 19],
				])}
				stroke="currentColor"
				strokeOpacity={0.28}
				strokeWidth={1}
				strokeDasharray="2 3"
			/>
		</svg>
	);
}
