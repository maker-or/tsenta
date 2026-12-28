import { type MotionValue, motion, useTransform } from "motion/react";
import { type ReactNode, type RefObject, useState } from "react";
import scribbles from "@/assets/brief-scribbles.webp";
import decemberTree from "@/assets/december-tree.svg";
import { DecemberMark } from "@/components/december-marks";
import { TsentaMark } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import {
	DialogClose,
	DialogContent,
	DialogTitle,
} from "@/components/ui/dialog";
import { useSidebar } from "@/components/ui/sidebar";
import {
	askAboutPrepare,
	askAboutSearch,
	askForReferral,
	type BriefAsk,
} from "@/lib/brief-ask";
import { type IconName, useIcons } from "@/lib/icon-context";
import { cn } from "@/lib/utils";
import type { BriefContent, BriefPart } from "../../convex/lib/brief";

/** The small brief's shape and corner, as parts of its width. */
const COVER = { ratio: 7 / 4, corner: 0.055 };

/**
 * The brief before it is opened: the same art and punched paper, and only its name.
 * Everything is sized by its width, so it is the same picture at any size.
 */
export function BriefCover({ making }: { making?: boolean }) {
	return (
		<div className="@container w-full" style={{ aspectRatio: COVER.ratio }}>
			<div
				className="relative size-full overflow-hidden text-left"
				style={{ borderRadius: `${100 * COVER.corner}cqw` }}
			>
				{/* Cut away under the paper, or it shines through at the bottom corner. */}
				<div
					className="absolute inset-0"
					style={{
						clipPath:
							"polygon(0 0, 100% 0, 100% 20%, 40% 20%, 40% 100%, 0 100%)",
						backgroundColor: "#1541c5",
						backgroundImage: `linear-gradient(rgb(21 65 197 / 65%), rgb(21 65 197 / 65%)), url(${scribbles})`,
						backgroundSize: "100% 100%, 36cqw auto",
					}}
				/>
				<div
					className="absolute right-0 bottom-0 flex w-[77%] items-center rounded-tl-[3.2cqw] bg-surface-5 pl-[11cqw]"
					style={{
						top: "3.55cqw",
						maskImage:
							"radial-gradient(circle at 4cqw 50%, transparent calc(1.5cqw - 0.5px), black calc(1.5cqw + 0.5px))",
						maskSize: "100% 20%",
					}}
				>
					<span className="text-[11.5cqw] text-foreground leading-[1.1] tracking-tight">
						{making ? (
							<>
								On its
								<br />
								way…
							</>
						) : (
							"Brief"
						)}
					</span>
				</div>
				<div className="absolute inset-0 rounded-[inherit] border border-black/[0.08] dark:border-white/[0.1]" />
			</div>
		</div>
	);
}

/** The first thing in it, in one line: the reason to open it. */
function firstLine({ prepare, search, quiet, reading }: BriefContent) {
	if (prepare[0]) return PREPARE[prepare[0].kind].title(prepare[0].company);
	if (search) return `Look at ${search.focus} jobs today`;
	if (quiet[0]) return "Ask someone inside for a referral";
	return reading[0]?.title;
}

/**
 * The brief before it is opened, on a phone. It is the top of what slides up: the art
 * with the day on it, and the punched paper under it. Without a brief it is on its way.
 */
export function BriefBanner({
	brief,
}: {
	brief?: { day: string; content: BriefContent };
}) {
	const date = brief && new Date(`${brief.day}T12:00:00Z`);
	const december = date?.getUTCMonth() === 11;
	return (
		<span className="relative block overflow-hidden rounded-3xl text-left">
			{/* Cut away under the paper, or it shines through along the edges. */}
			<span
				className="absolute inset-x-0 top-0 h-22"
				style={{
					clipPath:
						"polygon(0 0, 100% 0, 100% 74px, 96% 74px, 96% 100%, 4% 100%, 4% 74px, 0 74px)",
					backgroundColor: "#1541c5",
					backgroundImage: `linear-gradient(to right, #1541c5 10%, rgb(21 65 197 / 55%) 65%), url(${scribbles})`,
					backgroundSize: "100% 100%, 150px auto",
				}}
			/>
			<span className="relative flex h-14 items-center gap-1.5 px-5 text-base text-white">
				{date && (
					<>
						{date.toLocaleDateString("en-US", {
							weekday: "long",
							month: "long",
							day: "numeric",
							timeZone: "UTC",
						})}
						{december && (
							<img alt="" src={decemberTree} className="-mt-1 h-6 w-auto" />
						)}
					</>
				)}
			</span>
			<span className="relative block min-h-29 px-5 pt-9 pb-5">
				<span
					className="absolute inset-0 rounded-t-[20px] bg-surface-5"
					style={{
						maskImage:
							"radial-gradient(circle at 50% 16px, transparent 4.5px, black 5.5px)",
						maskSize: "12.5% 100%",
					}}
				/>
				<span className="relative block text-[28px] text-foreground leading-tight tracking-tight">
					{brief ? "Brief" : "On its way…"}
				</span>
				{brief && (
					<span className="relative mt-1 line-clamp-2 text-base text-muted-foreground leading-snug">
						{firstLine(brief.content)}
					</span>
				)}
			</span>
			<span className="absolute inset-0 rounded-[inherit] border border-black/[0.08] dark:border-white/[0.1]" />
		</span>
	);
}

type Flight = {
	/** From 0, the small brief in its place, to 1, the open one. */
	flight: MotionValue<number>;
	/** Where the small one is. Null when it has no place on the page. */
	from: RefObject<DOMRect | null>;
	/** They asked for less motion, so it only fades. */
	still: boolean;
	/** Only for the components page. In the app it leaves some of the page in sight. */
	fullScreen?: boolean;
	/** On a phone it slides up and down instead. Null when it is just there. */
	slide?: "in" | "out" | null;
};

// Moving only `transform`, as one value, lets the browser do it without redrawing or
// waiting for the page. In seconds, and no longer out than `MOTION.close` in the card.
const SLIDE = {
	up: { transform: "translateY(0%)" },
	down: { transform: "translateY(100%)" },
	in: { duration: 0.4, ease: [0.32, 0.72, 0, 1] },
	out: { duration: 0.26, ease: [0.32, 0.72, 0, 1] },
} as const;

const CORNER = 24;
const mix = (a: number, b: number, at: number) => a + (b - a) * at;

/** How much smaller the open brief is when it covers the small one. */
function shrunk(from: DOMRect, fullScreen: boolean) {
	const width = (fullScreen ? 1 : 0.8) * window.innerWidth;
	const height = (fullScreen ? 1 : 0.9) * window.innerHeight;
	return {
		width,
		height,
		scale: Math.max(from.width / width, from.height / height),
	};
}

/**
 * Where the open brief is on its way out of the small brief, or back into it. Their top left
 * corners meet, so the paper of one lies on the paper of the other. The rest is cut off.
 */
function placeAt(at: number, from: DOMRect | null, fullScreen: boolean) {
	const open = fullScreen ? 0 : CORNER;
	if (!from || at === 1) {
		return { transform: "none", clipPath: `inset(0px round ${open}px)` };
	}
	const { width, height, scale } = shrunk(from, fullScreen);
	const x = from.x - (document.documentElement.clientWidth - width) / 2;
	const y = from.y - (window.innerHeight - height) / 2;
	const rest = 1 - at;
	const right = rest * (width - from.width / scale);
	const bottom = rest * (height - from.height / scale);
	const corner = mix((COVER.corner * from.width) / scale, open, at);
	return {
		transform: `translate(${x * rest}px, ${y * rest}px) scale(${mix(scale, 1, at)})`,
		clipPath: `inset(0px ${right}px ${bottom}px 0px round ${corner}px)`,
	};
}

export function BriefSheet({
	day,
	children,
	flight,
	from,
	still,
	fullScreen: asked = false,
	slide = null,
}: Flight & {
	day: string;
	children: ReactNode;
}) {
	// A phone has no room to spare, so there it fills the screen, and the art is above
	// the paper instead of beside it.
	const { isMobile: phone } = useSidebar();
	const fullScreen = asked || phone;
	const transform = useTransform(
		flight,
		(at) => placeAt(at, from.current, fullScreen).transform,
	);
	const clipPath = useTransform(
		flight,
		(at) => placeAt(at, from.current, fullScreen).clipPath,
	);
	// One gives way to the other, so their words are never on top of each other.
	const cover = useTransform(flight, [0, 0.3], [1, 0]);
	const words = useTransform(flight, [0.2, 0.6], [0, 1]);
	const rect = from.current;
	const date = new Date(`${day}T12:00:00Z`);
	const december = date.getUTCMonth() === 11;
	const weekday = date.toLocaleDateString("en-US", {
		weekday: "long",
		timeZone: "UTC",
	});
	const month = date
		.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })
		.toLowerCase();
	const icons = useIcons();
	return (
		<DialogContent
			showCloseButton={false}
			// The window in it does the moving, so the dialog itself holds still. With less
			// motion it is the other way around.
			className={cn(
				"inset-0 m-auto max-w-none rounded-none bg-transparent! p-0 shadow-none!",
				fullScreen ? "size-full" : "h-[90dvh] w-[80vw]",
				"transform-none!",
				!still && "opacity-100!",
			)}
		>
			<motion.div
				{...(phone && {
					initial: slide === "in" ? SLIDE.down : false,
					animate: slide === "out" ? SLIDE.down : SLIDE.up,
					transition: slide === "out" ? SLIDE.out : SLIDE.in,
				})}
				className="relative size-full overflow-hidden [--band:calc(env(safe-area-inset-top,0px)+6.5rem)]"
				style={{
					...(!phone && { transform, transformOrigin: "0 0", clipPath }),
					backgroundColor: "#1541c5",
					backgroundImage: `linear-gradient(to top, #1541c5 0%, #1541c5 max(9dvh, 10.5vw), rgb(21 65 197 / 65%) max(17dvh, 17vw)), url(${scribbles})`,
					backgroundSize: `100% 100%, ${fullScreen ? "clamp(30dvh, 36vw, 800px)" : "clamp(30dvh, 29vw, 640px)"} auto`,
					backgroundRepeat: "no-repeat, repeat",
				}}
			>
				{/* The day is written on the art, so the art is calmer behind it. */}
				<div
					aria-hidden="true"
					className="absolute inset-x-0 top-0 h-(--band) bg-linear-to-t from-25% from-[#1541c5] to-transparent md:hidden"
				/>
				<DialogClose asChild>
					<Button
						variant="ghost"
						size="icon-sm"
						className="absolute top-3 left-3 rounded-full bg-[#1541c5] text-white hover:text-white max-md:top-[calc(env(safe-area-inset-top,0px)+0.75rem)] max-md:right-3 max-md:left-auto max-md:size-11 max-md:[&_svg]:size-6!"
						aria-label="Close"
					>
						<icons.x />
					</Button>
				</DialogClose>
				<time
					dateTime={day}
					className="absolute bottom-[calc(3dvh+env(safe-area-inset-bottom,0px))] left-[max(1.25vw,8px)] text-primary-foreground dark:text-foreground text-[clamp(11px,2.72vw,44px)] leading-tight tracking-tight max-md:top-[calc(env(safe-area-inset-top,0px)+1.25rem)] max-md:bottom-auto max-md:left-6 max-md:text-[22px]"
				>
					<span className="flex items-center gap-[0.2em]">
						{date.getUTCDate()}’{month}
						{december && (
							<img
								alt=""
								src={decemberTree}
								className="h-[1.4em] w-auto -mt-[0.2em]"
							/>
						)}
					</span>
					<span className="block text-[1.22em]">{weekday}</span>
				</time>
				<div className="absolute -right-px -bottom-px h-[95%] w-[77%] max-md:top-(--band) max-md:h-auto max-md:w-auto max-md:-left-px">
					{/* The holes are cut in the paper alone, so the text can scroll without redoing them. */}
					<div
						aria-hidden="true"
						className="absolute inset-0 rounded-tl-[clamp(18px,2.56vw,46px)] bg-surface-5 max-md:rounded-t-[28px]"
						style={
							phone
								? {
										maskImage:
											"radial-gradient(circle at 50% 18px, transparent 5.5px, black 6.5px)",
										maskSize: "16.666667% 100%",
									}
								: {
										maskImage:
											"radial-gradient(circle at clamp(10px, 1.52vw, 26px) 50%, transparent calc(clamp(4px, 0.86vw, 14px) - 0.5px), black calc(clamp(4px, 0.86vw, 14px) + 0.5px))",
										maskSize: "100% 16.666667%",
									}
						}
					/>
					<DialogTitle className="sr-only">
						Morning brief for {weekday}, {day}
					</DialogTitle>
					<motion.div
						style={{ opacity: words }}
						className="relative flex h-full flex-col pl-[clamp(26px,5.6vw,100px)] pr-[clamp(14px,4vw,84px)] max-md:px-6 max-md:pt-9"
					>
						<div className="mt-[0.6vw] w-[clamp(28px,4.8vw,70px)] shrink-0 py-[2.4dvh] max-md:hidden">
							{december ? (
								<DecemberMark />
							) : (
								<TsentaMark className="w-full text-[#1541c5] dark:text-[#91b6ff]" />
							)}
						</div>
						<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 pr-2 max-md:-mr-6 max-md:pr-6 max-md:pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
							{children}
						</div>
					</motion.div>
				</div>
				{!still && rect && (
					<motion.div
						aria-hidden="true"
						className="pointer-events-none absolute top-0 left-0"
						style={{
							opacity: cover,
							width: rect.width / shrunk(rect, fullScreen).scale,
						}}
					>
						<BriefCover />
					</motion.div>
				)}
			</motion.div>
		</DialogContent>
	);
}

type Cover = {
	format: string;
	ogImage?: string;
	ogColor?: string;
};

const covers: Partial<
	Record<string, { icon: IconName; position: string; hue: number }>
> = {
	Article: { icon: "file", position: "15%", hue: 0 },
	Video: { icon: "play", position: "52%", hue: 36 },
	Guide: { icon: "square-library", position: "77%", hue: -55 },
	Audio: { icon: "play", position: "33%", hue: 12 },
};

// Use the most common opaque color, grouping nearby shades to ignore image noise.
function coverColor(image: HTMLImageElement) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 16;
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	ctx.drawImage(image, 0, 0, 16, 16);
	let data: Uint8ClampedArray;
	try {
		data = ctx.getImageData(0, 0, 16, 16).data;
	} catch {
		// Cross-origin artwork may only be displayed. Prefer supplied metadata for it.
		return;
	}
	const counts = new Map<number, number>();
	let best = 0;
	let color: string | undefined;
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] < 128) continue;
		const r = data[i],
			g = data[i + 1],
			b = data[i + 2];
		const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
		const count = (counts.get(key) ?? 0) + 1;
		counts.set(key, count);
		if (count > best) {
			best = count;
			color = `rgb(${r} ${g} ${b})`;
		}
	}
	return color;
}

function ResourceCover({ item }: { item: Cover }) {
	const icons = useIcons();
	const cover = covers[item.format] ?? {
		icon: "link",
		position: "90%",
		hue: 0,
	};
	const Icon = icons[cover.icon];
	const [loaded, setLoaded] = useState<{ src: string; color: string } | null>(
		null,
	);
	const art = loaded && loaded.src === item.ogImage ? loaded : null;
	const symbol = (
		<Icon
			className={
				cover.icon === "play"
					? "size-[42%] fill-current"
					: "size-[42%] [&_[fill-opacity]]:[fill-opacity:0.8]"
			}
		/>
	);
	return (
		<div
			aria-hidden="true"
			className="relative isolate aspect-[1.91/1] w-full overflow-hidden rounded-2xl bg-surface-2"
		>
			<div
				className="absolute inset-0 grid place-items-center"
				style={{
					color: "color-mix(in srgb, #1541c5 24%, white)",
					backgroundImage: `linear-gradient(#1541c59c,#1541c59c),url(${scribbles})`,
					backgroundSize: "cover",
					backgroundPosition: `center ${cover.position}`,
					filter: `hue-rotate(${cover.hue}deg)`,
				}}
			>
				{symbol}
			</div>
			{item.ogImage && (
				<img
					key={item.ogImage}
					alt=""
					src={item.ogImage}
					loading="lazy"
					decoding="async"
					referrerPolicy="no-referrer"
					onLoad={({ currentTarget: image }) =>
						setLoaded({
							src: image.getAttribute("src") ?? "",
							color: item.ogColor ?? coverColor(image) ?? "#1541c5",
						})
					}
					onError={(event) => {
						setLoaded(null);
						event.currentTarget.hidden = true;
					}}
					className="absolute inset-0 size-full object-cover"
				/>
			)}
			{art && (
				<span
					className="absolute bottom-[8%] left-[5%] grid aspect-square h-[35%] place-items-center rounded-full [&_svg]:size-[58%]"
					style={{
						backgroundColor: `color-mix(in srgb, ${art.color} 18%, white)`,
						color: `color-mix(in srgb, ${art.color} 40%, black)`,
					}}
				>
					{symbol}
				</span>
			)}
		</div>
	);
}

/** One of the four parts. They all look alike, since none matters more. */
function Part({ title, children }: { title: ReactNode; children: ReactNode }) {
	return (
		<section className="border-t border-border pt-6 first-of-type:border-t-0 first-of-type:pt-0 @lg:pt-8">
			<h2 className="text-pretty text-[clamp(1.25rem,3.85cqw,2rem)] leading-[1.25] tracking-tight">
				{title}
			</h2>
			{children}
		</section>
	);
}

/** One thing in a part, with the button that starts it. */
function Item({
	title,
	children,
	action,
}: {
	title: string;
	children: ReactNode;
	action: ReactNode;
}) {
	return (
		<li className="grid gap-4 py-5 last:pb-0 @lg:grid-cols-[minmax(0,1fr)_auto] @lg:items-center @lg:gap-6">
			<div className="min-w-0">
				<h3 className="break-words text-lg leading-snug font-semibold tracking-tight">
					{title}
				</h3>
				{children}
			</div>
			<div className="grid @lg:block">{action}</div>
		</li>
	);
}

/** When it is, in the employer's own words. */
function When({ children }: { children: string }) {
	const icons = useIcons();
	return (
		<p className="mt-1 flex items-start gap-1.5 leading-relaxed text-[var(--ink)]">
			<span aria-hidden="true" className="mt-[0.3em]">
				<icons.clock className="size-[1em]" />
			</span>
			{children}
		</p>
	);
}

const PREPARE: Record<
	BriefContent["prepare"][number]["kind"],
	{ title: (company: string) => string; action: string }
> = {
	interview: {
		title: (company) => `Interview with ${company}`,
		action: "Practise with Mochi",
	},
	assessment: {
		title: (company) => `Assessment from ${company}`,
		action: "Plan it with Mochi",
	},
	offer: {
		title: (company) => `Offer from ${company}`,
		action: "Go through it with Mochi",
	},
	reply: {
		title: (company) => `${company} is waiting for your reply`,
		action: "Write it with Mochi",
	},
	reminder: {
		title: (company) => `Reminder from ${company}`,
		action: "Do it with Mochi",
	},
};

const UNCHECKED: Record<BriefPart, string> = {
	prepare: "your mail",
	search: "new jobs",
	quiet: "who hasn’t replied",
	reading: "new articles",
};

function RoleCounts({
	roles,
	partial,
}: Pick<NonNullable<BriefContent["search"]>, "roles" | "partial">) {
	const largest = Math.max(...roles.map(({ count }) => count));
	return (
		<>
			<dl className="mt-6 grid w-full gap-3">
				{roles.map(({ name, count }) => (
					<div
						key={name}
						className="flex items-center gap-2 text-sm @lg:gap-5 @lg:text-base"
					>
						<dt className="w-[min(45%,10em)] shrink-0 break-words">{name}</dt>
						<dd className="flex flex-1 items-center gap-2 tabular-nums">
							<span className="min-w-0 flex-1" aria-hidden="true">
								<span
									className="block h-2 rounded-full bg-[var(--ink)]"
									style={{
										width: `${(100 * count) / largest}%`,
										opacity: count === largest ? 1 : 0.45,
									}}
								/>
							</span>
							<span className="min-w-[2ch] text-right">{count}</span>
						</dd>
					</div>
				))}
			</dl>
			<p className="mt-3 text-sm text-muted-foreground">
				Jobs posted on Tsenta in the past week
				{partial && ", counting only the first ones"}
			</p>
		</>
	);
}

export function Digest({
	content: { prepare, search, quiet, reading, unchecked },
	sandbox,
	onAsk,
}: {
	content: BriefContent;
	sandbox?: boolean;
	/** Opens Mochi, who starts on it right away. */
	onAsk: (ask: BriefAsk) => void;
}) {
	return (
		<article className="@container grid gap-9 pt-2 [--ink:#1541c5] @lg:gap-12 dark:[--ink:#91b6ff]">
			{sandbox && (
				<p className="-mb-5 text-sm text-muted-foreground @lg:-mb-8">
					Dummy data · Made-up jobs, mail and people
				</p>
			)}
			{prepare.length > 0 && (
				<Part title="Get ready for what’s next">
					<ul className="mt-1 divide-y divide-border/60">
						{prepare.map((item, index) => (
							<Item
								key={item.messageId}
								title={PREPARE[item.kind].title(item.company)}
								action={
									<Button
										variant="secondary"
										onClick={() => onAsk(askAboutPrepare(item, index))}
									>
										{PREPARE[item.kind].action}
									</Button>
								}
							>
								{item.when && <When>{item.when}</When>}
								<p className="mt-1 text-pretty leading-relaxed">{item.tip}</p>
							</Item>
						))}
					</ul>
				</Part>
			)}
			{search && (
				<Part
					title={
						<>
							Look at{" "}
							<strong className="font-semibold text-[var(--ink)]">
								{search.focus}
							</strong>{" "}
							jobs today
						</>
					}
				>
					<p className="mt-3 text-pretty leading-relaxed">{search.tip}</p>
					{search.roles.length > 0 && <RoleCounts {...search} />}
					<Button
						className="mt-5 w-full @lg:w-auto"
						variant="secondary"
						onClick={() => onAsk(askAboutSearch(search))}
					>
						Explore with Mochi
					</Button>
				</Part>
			)}
			{quiet.length > 0 && (
				<Part title="Ask someone inside for a referral">
					<p className="mt-3 text-pretty leading-relaxed">
						We haven’t seen a reply to{" "}
						{quiet.length === 1 ? "this one" : "these"} yet. Mochi finds the
						right person and writes the note. You send it.
					</p>
					<ul className="mt-1 divide-y divide-border/60">
						{quiet.map((item, index) => (
							<Item
								key={item.company}
								title={item.company}
								action={
									<Button
										variant="secondary"
										aria-label={`Ask for a referral at ${item.company}`}
										onClick={() => onAsk(askForReferral(item, index))}
									>
										Ask for a referral
									</Button>
								}
							>
								<p className="mt-1 leading-relaxed text-muted-foreground">
									{item.role} · Applied {item.days} days ago
								</p>
							</Item>
						))}
					</ul>
				</Part>
			)}
			{reading.length > 0 && (
				<Part title="Worth your time">
					<ul className="mt-1 divide-y divide-border/60">
						{reading.map((item) => (
							<li
								key={item.url}
								className="grid items-start gap-4 py-6 last:pb-0 @lg:grid-cols-[minmax(0,1fr)_30%] @lg:gap-6"
							>
								<div className="@lg:col-start-2 @lg:row-start-1">
									<ResourceCover
										item={{ format: "Article", ogImage: item.image }}
									/>
								</div>
								<div className="@lg:col-start-1 @lg:row-start-1">
									<p className="text-sm text-muted-foreground">
										{item.source} ·{" "}
										<time dateTime={item.published}>
											{new Date(item.published).toLocaleDateString("en-US", {
												month: "long",
												day: "numeric",
												timeZone: "UTC",
											})}
										</time>
									</p>
									<h3 className="mt-1 text-balance text-lg leading-snug font-semibold tracking-tight">
										{item.title}
									</h3>
									<p className="mt-1 mb-4 text-pretty leading-relaxed">
										{item.reason}
									</p>
									<Button
										asChild
										variant="secondary"
										className="w-full @lg:w-auto"
									>
										<a
											target="_blank"
											rel="noopener noreferrer"
											href={item.url}
											aria-label={`Read ${item.title}`}
										>
											Read article
										</a>
									</Button>
								</div>
							</li>
						))}
					</ul>
				</Part>
			)}
			{unchecked.length > 0 && (
				<p className="text-sm text-muted-foreground">
					We couldn’t check{" "}
					{new Intl.ListFormat("en-US").format(
						unchecked.map((part) => UNCHECKED[part]),
					)}{" "}
					this time.
				</p>
			)}
		</article>
	);
}
