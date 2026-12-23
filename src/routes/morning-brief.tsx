import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import scribbles from "@/assets/brief-scribbles.webp";
import decemberTree from "@/assets/december-tree.svg";
import { AppSidebar } from "@/components/app-sidebar";
import { DecemberMark } from "@/components/december-marks";
import { JobSearchComposer } from "@/components/job-search-composer";
import { MonthlySummary } from "@/components/monthly-summary";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useApplications } from "@/components/use-applications";
import { type IconName, useIcons } from "@/lib/icon-context";
import { never, PretendBackend } from "@/showcase/pretend-backend";
export const Route = createFileRoute("/morning-brief")({
	head: () => ({
		meta: [
			{ title: "Morning brief · Tsenta" },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: MorningBrief,
});

function BackdropSummary() {
	return <MonthlySummary applications={useApplications()} />;
}

// Use the dashboard's loading state as scenery without starting a session.
function HomeBackdrop() {
	return (
		<div
			inert
			className="fixed inset-0 overflow-hidden bg-surface-1 brightness-75 dark:brightness-100"
		>
			<div className="opacity-35 blur-[3px]">
				<PretendBackend
					answers={{ list: never }}
					dashboard={{
						balance: { status: "loading" },
						firstName: { status: "loading" },
					}}
				>
					<SidebarProvider>
						<AppSidebar />
						<SidebarInset className="bg-surface-1">
							<div className="mx-auto grid w-full max-w-[640px] gap-12 px-6 pt-24">
								<BackdropSummary />
								<JobSearchComposer />
							</div>
						</SidebarInset>
					</SidebarProvider>
				</PretendBackend>
			</div>
		</div>
	);
}

function MorningBrief() {
	const icons = useIcons();
	return (
		<main>
			<HomeBackdrop />
			<Dialog defaultOpen>
				<div className="fixed inset-0 grid place-content-center">
					<DialogTrigger asChild>
						<Button>Open morning brief</Button>
					</DialogTrigger>
				</div>
				<DialogContent
					showCloseButton={false}
					className="h-[90dvh] w-[80vw] max-w-none overflow-hidden p-0"
					style={{
						backgroundImage: `linear-gradient(to top, #1541c5 0%, #1541c5 max(9dvh, 10.5vw), rgb(21 65 197 / 65%) max(17dvh, 17vw)), url(${scribbles})`,
						backgroundSize: "100% 100%, clamp(30dvh, 29vw, 640px) auto",
						backgroundRepeat: "no-repeat, repeat",
					}}
				>
					<time
						dateTime="2025-12-23"
						className="absolute bottom-[3dvh] left-[1.25vw] text-primary-foreground dark:text-foreground text-[clamp(11px,2.72vw,44px)] leading-tight tracking-tight"
					>
						<span className="flex items-center gap-[0.2em]">
							23’dec
							<img
								alt=""
								src={decemberTree}
								className="h-[1.4em] w-auto -mt-[0.2em]"
							/>
						</span>
						<span className="block text-[1.22em]">Tuesday</span>
					</time>
					<div
						className="absolute bottom-0 right-0 h-[95%] w-[77%] rounded-tl-[clamp(18px,2.56vw,46px)]"
						style={{
							backgroundColor: "inherit",
							maskImage:
								"radial-gradient(circle at clamp(10px, 1.52vw, 26px) 50%, transparent calc(clamp(4px, 0.86vw, 14px) - 0.5px), black calc(clamp(4px, 0.86vw, 14px) + 0.5px))",
							maskSize: "100% 16.666667%",
						}}
					>
						<DialogClose asChild>
							<Button
								variant="ghost"
								size="icon-sm"
								className="absolute right-2 top-2"
								aria-label="Close"
							>
								<icons.x />
							</Button>
						</DialogClose>
						<DialogTitle className="sr-only">
							Morning brief for Tuesday, December 23
						</DialogTitle>
						<div className="flex h-full flex-col pl-[clamp(26px,5.6vw,100px)] pr-[clamp(14px,4vw,84px)]">
							<div className="mt-[0.6vw] w-[clamp(28px,4.8vw,70px)] shrink-0 py-[2.4dvh]">
								<DecemberMark />
							</div>
							<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 pr-2">
								<Digest />
							</div>
						</div>
					</div>
				</DialogContent>
			</Dialog>
		</main>
	);
}

// Illustrative counts and reading selection for this visual study only.
const roles = [
	{ name: "Product design", count: 24 },
	{ name: "UX design", count: 16 },
	{ name: "Mobile design", count: 9 },
];
const largestCount = Math.max(...roles.map((role) => role.count));

type Resource = {
	format: string;
	source: string;
	duration: string;
	title: string;
	reason: string;
	action: string;
	preview: string;
	ogImage?: string;
	ogColor?: string;
};

const resources: Resource[] = [
	{
		format: "Article",
		source: "Fieldnotes",
		duration: "6 min read",
		title: "How to tell the story behind a redesign",
		reason:
			"Open your walkthrough with the problem patients faced when they tried to reschedule.",
		action: "Read article",
		preview:
			"Start with the moment a user got stuck. A patient needed to move an appointment, but the only option was to cancel and start again. Now show the first design decision that changed that experience.",
	},
	{
		format: "Video",
		source: "Studio Hours",
		duration: "8 min watch",
		title: "A design critique in real time",
		reason:
			"Watch how a designer explains a trade-off when the interviewer challenges their choice.",
		action: "Watch video",
		preview:
			"In this sample segment, the interviewer asks why the team added a confirmation step. The designer walks through two prototypes and the booking mistakes they saw in testing.",
	},
	{
		format: "Guide",
		source: "Access Lab",
		duration: "5 min exercise",
		title: "Test a booking flow without a mouse",
		reason:
			"Try this on your date picker to spot where keyboard users might lose their place.",
		action: "Open guide",
		preview:
			"Tab to the date picker, choose a day with the keyboard, then close the calendar. Can you tell which date you selected and where the next Tab press will take you?",
	},
];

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

function ResourceCover({ item }: { item: Resource }) {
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

function PreviewAction({
	label,
	title,
	children,
	primary = false,
}: {
	label: string;
	title: string;
	children: string;
	primary?: boolean;
}) {
	const icons = useIcons();
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button
					className="max-[370px]:px-2 max-[370px]:text-xs"
					variant={primary ? "primary" : "secondary"}
					trailingIcon={icons["arrow-right"]}
				>
					{label}
				</Button>
			</DialogTrigger>
			<DialogContent>
				<p className="mb-2 text-sm text-muted-foreground">Preview only</p>
				<DialogTitle>{title}</DialogTitle>
				<p className="mt-3 leading-relaxed">{children}</p>
			</DialogContent>
		</Dialog>
	);
}

function Digest() {
	const icons = useIcons();
	return (
		<article className="@container pt-2 [--ink:#1541c5] dark:[--ink:#91b6ff]">
			<section>
				<p className="text-pretty text-[clamp(1.125rem,3.85cqw,2rem)] leading-[1.25] tracking-tight">
					You’re meeting Lanternfield at{" "}
					<time
						dateTime="15:00"
						className="inline-flex items-center gap-[0.16em] whitespace-nowrap text-[var(--ink)]"
					>
						<span aria-hidden="true">
							<icons.clock className="size-[0.94em]" />
						</span>
						<span className="relative">
							3 PM
							<svg
								aria-hidden="true"
								viewBox="0 0 84 9"
								className="absolute top-full left-0 w-full"
								fill="none"
							>
								<path
									d="M2 6Q32 0 81 4Q64 4 48 7"
									stroke="currentColor"
									strokeWidth="2.6"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</svg>
						</span>
					</time>{" "}
					today.
					<br className="hidden @lg:block" /> Let’s practise your portfolio
					walkthrough.
				</p>
				<div className="mt-5">
					<PreviewAction
						primary
						label="Prepare with Mochi"
						title="Start a chat with Mochi"
					>
						Help me practise my portfolio walkthrough for today’s Lanternfield
						interview. Ask me one question at a time.
					</PreviewAction>
				</div>
			</section>
			<div className="mt-9 grid grid-cols-1 gap-9 @lg:mt-12 @lg:gap-12">
				<section className="border-t border-border pt-6 @lg:pt-8">
					<h2 className="text-xl font-semibold tracking-tight @lg:text-2xl">
						In your field
					</h2>
					<p className="mt-2 text-pretty leading-relaxed">
						<strong className="font-semibold text-[var(--ink)]">
							Product design
						</strong>{" "}
						had the most new openings this week, with 50% more postings than UX
						design.
					</p>
					<dl className="my-6 grid w-full gap-3">
						{roles.map(({ name, count }) => (
							<div
								key={name}
								className="flex items-center gap-2 text-sm @lg:gap-5 @lg:text-base"
							>
								<dt className="w-[7.4em] shrink-0">{name}</dt>
								<dd className="flex flex-1 items-center gap-2 tabular-nums">
									<span className="min-w-0 flex-1" aria-hidden="true">
										<span
											className="block h-2 rounded-full bg-[var(--ink)]"
											style={{
												width: `${(100 * count) / largestCount}%`,
												opacity: count === largestCount ? 1 : 0.45,
											}}
										/>
									</span>
									<span className="min-w-[2ch] text-right">{count}</span>
								</dd>
							</div>
						))}
					</dl>
					<PreviewAction label="Explore roles" title="Start a chat with Mochi">
						Find product design roles that fit my experience researching and
						shipping booking flows. Keep my current search preferences.
					</PreviewAction>
				</section>
				<section className="border-t border-border pt-6 @lg:pt-8">
					<h2 className="text-xl font-semibold tracking-tight @lg:text-2xl">
						Worth your time
					</h2>
					<ul className="divide-y divide-border/60">
						{resources.map((item) => (
							<li
								key={item.title}
								className="grid items-start gap-4 py-6 last:pb-0 @lg:grid-cols-[minmax(0,1fr)_30%] @lg:gap-6"
							>
								<div className="@lg:col-start-2 @lg:row-start-1">
									<ResourceCover item={item} />
								</div>
								<div className="@lg:col-start-1 @lg:row-start-1">
									<p className="text-sm text-muted-foreground">
										{item.source} · {item.duration}
									</p>
									<h3 className="mt-2 text-balance text-[clamp(1.25rem,3.8cqw,1.75rem)] leading-tight font-bold tracking-tight">
										{item.title}
									</h3>
									<p className="mt-2 mb-4 text-pretty leading-relaxed">
										{item.reason}
									</p>
									<PreviewAction label={item.action} title={item.title}>
										{item.preview}
									</PreviewAction>
								</div>
							</li>
						))}
					</ul>
				</section>
			</div>
		</article>
	);
}
