import {
	type CSSProperties,
	type PointerEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { TsentaMark } from "@/components/tsenta-logo";
import { spring } from "@/lib/springs";
import styles from "./december-marks.module.css";

// Stagger the landing points along the base of the 22 × 20 mark.
const snow = [3, 16, 8, 20, 12, 5, 1, 14, 10, 18, 6.5];

const strips = Array.from({ length: 11 }, (_, i) => i * 2);
type Clump = { id: number; x: number; y: number; radius: number; push: number };

function Snowfall() {
	const drift = useRef<SVGGElement>(null);
	const previous = useRef<{ x: number; time: number } | null>(null);
	const velocity = useRef(0);
	const releaseTimer = useRef<number | undefined>(undefined);
	useEffect(() => () => window.clearTimeout(releaseTimer.current), []);
	const sequence = useRef(0);
	const [falling, setFalling] = useState<Clump[]>([]);

	// A zero push means the brush is still carrying this piece.
	function release() {
		window.clearTimeout(releaseTimer.current);
		const speed = velocity.current;
		velocity.current = 0;
		if (!speed) return;
		setFalling((pieces) =>
			pieces.map((piece) =>
				piece.push
					? piece
					: {
							...piece,
							push:
								Math.sign(speed) *
								(12 + Math.min(1.4, Math.abs(speed)) * 105) *
								(0.72 + ((piece.id * 7) % 11) * 0.055),
						},
			),
		);
	}

	function sweep(event: PointerEvent<SVGRectElement>) {
		const last = previous.current;
		const to = event.clientX;
		if (
			!last ||
			event.pointerType !== "mouse" ||
			!drift.current ||
			!window.matchMedia(
				"(hover: hover) and (prefers-reduced-motion: no-preference)",
			).matches
		)
			return;
		const from = last.x;
		const dx = to - from;
		if (Math.abs(dx) < 2) return;
		previous.current = { x: to, time: event.timeStamp };
		if (dx * velocity.current < 0) release();
		// Measure px/ms so identical movements feel consistent across input rates.
		const speed = dx / Math.max(8, Math.min(100, event.timeStamp - last.time));
		velocity.current = velocity.current
			? velocity.current * 0.35 + speed * 0.65
			: speed;
		const area = event.currentTarget.getBoundingClientRect();
		const width = area.width / strips.length;
		const hit: Clump[] = [];
		const regrow: Animation[] = [];
		// Sample the whole stroke so fast passes don't leave gaps between events.
		for (const [i, strip] of Array.from(drift.current.children).entries()) {
			const x = area.left + (i + 0.5) * width;
			if (x < Math.min(from, to) - 3 || x > Math.max(from, to) + 3) continue;
			const mound = strip.firstElementChild;
			if (!mound) continue;
			const bounds = mound.getBoundingClientRect();
			const animation = mound.getAnimations()[0];
			if (bounds.height < 1 || !animation) continue;
			regrow.push(animation);
			hit.push({
				id: sequence.current++,
				x,
				y: bounds.top + bounds.height / 2,
				radius: Math.max(1.2, Math.min(width, bounds.height) * 0.54),
				push: 0,
			});
		}
		for (const animation of regrow) animation.currentTime = 0;
		const direction = Math.sign(dx);
		const base = area.bottom - 1;
		setFalling((old) => {
			if (!hit.length && !old.some((piece) => !piece.push)) return old;
			let n = 0;
			return [...old, ...hit].map((piece) => {
				if (piece.push) return piece;
				// Pack the snow against the leading edge of the bristles in short rows.
				const slot = n++;
				return {
					...piece,
					x: to + direction * (3 + (slot % 4) * 3.5),
					y: base - piece.radius - Math.floor(slot / 4) * 3,
				};
			});
		});
		window.clearTimeout(releaseTimer.current);
		if (to <= area.left + 2 || to >= area.right - 2) release();
		else
			releaseTimer.current = window.setTimeout(
				release,
				1000 * spring.fast.duration,
			);
	}

	return (
		<g fill="#e0f3ff" stroke="#86bfee" strokeWidth=".25">
			{snow.map((x, i) => (
				<circle
					key={x}
					cx={x}
					cy="19"
					r={0.39 + (i % 3) * 0.1}
					className={styles.flake}
					style={{ animationDelay: `${i * spring.slow.duration * 1.5}s` }}
				/>
			))}
			{/* Each slice regrows independently, preserving the outline of the drift. */}
			<g ref={drift}>
				{strips.map((x) => (
					<svg
						aria-hidden="true"
						key={x}
						x={x}
						y="15"
						width="2"
						height="5"
						viewBox={`${x} 15 2 5`}
						overflow="hidden"
					>
						<path
							className={styles.drift}
							d="M0 19.5Q0 18.3 2 18.4Q4 16 7 18Q9 17 11 18.3Q14 18 15 17Q17 15.8 19 17.8Q22 17.8 22 19.5Z"
						/>
					</svg>
				))}
			</g>
			{falling.length > 0 &&
				createPortal(
					<svg
						aria-hidden="true"
						className="fixed inset-0 pointer-events-none h-dvh w-full z-[calc(var(--z-modal)+1)]"
						fill="#e0f3ff"
						stroke="#86bfee"
						strokeWidth=".6"
					>
						{falling.map(({ id, x, y, radius, push }) => (
							<g
								key={id}
								className={push ? styles.tumble : undefined}
								style={
									{
										"--push": `${push}px`,
										"--lift": `${-Math.min(32, Math.abs(push) * 0.18)}px`,
										"--flight": `${900 + (id % 4) * 55}ms`,
									} as CSSProperties
								}
								onAnimationEnd={(e) => {
									if (e.target === e.currentTarget)
										setFalling((old) => old.filter((piece) => piece.id !== id));
								}}
							>
								<g className={push ? styles.push : undefined}>
									<circle cx={x} cy={y} r={radius} />
									<circle
										cx={x - radius}
										cy={y - radius * 1.8}
										r={radius * 0.45}
									/>
								</g>
							</g>
						))}
					</svg>,
					document.body,
				)}
			{/* Reveal the brush on approach. Only the snow strip handles sweeping. */}
			<rect
				x="-2"
				y="-4"
				width="26"
				height="26"
				fill="transparent"
				stroke="none"
				className={styles.brush}
			/>
			<rect
				x="0"
				y="15.5"
				width="22"
				height="5"
				fill="transparent"
				stroke="none"
				className={styles.brush}
				onPointerEnter={(e) => {
					previous.current = { x: e.clientX, time: e.timeStamp };
				}}
				onPointerMove={sweep}
				onPointerLeave={() => {
					previous.current = null;
					release();
				}}
			/>
		</g>
	);
}

export function DecemberMark() {
	return (
		<span aria-hidden="true" className="relative block w-full text-[#98613e]">
			<TsentaMark className="w-full" />
			<svg
				aria-hidden="true"
				viewBox="0 0 22 20"
				className="absolute inset-0 w-full overflow-visible"
				fill="none"
				strokeLinecap="round"
				strokeLinejoin="round"
			>
				<path
					d="M10 6Q5 5 5 0M6 3Q3 3 2 1M12 6Q17 5 17 0M16 3Q19 3 20 1"
					stroke="currentColor"
					strokeWidth="1.4"
				/>
				<circle cx="11" cy="7.6" r="2.65" fill="#ed3838" />
				<circle cx="10.3" cy="6.7" r=".68" fill="#fff4ed" />
				<Snowfall />
			</svg>
		</span>
	);
}
