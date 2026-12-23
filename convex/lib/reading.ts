// "Worth your time": recent articles from a short list of sources we chose. The
// brief only ever links to these, and nothing about the person is sent to them.
import { plainText } from "./jobs";

export type Track = "software" | "testing" | "design";
type Source = { name: string; feed: string };

const SOURCES: Record<Track, Source[]> = {
	software: [
		{ name: "The Pragmatic Engineer", feed: "https://blog.pragmaticengineer.com/rss/" },
		{ name: "GitHub Engineering", feed: "https://github.blog/engineering/feed/" },
		{ name: "CSS-Tricks", feed: "https://css-tricks.com/feed/" },
		{ name: "web.dev", feed: "https://web.dev/static/blog/feed.xml" },
	],
	testing: [
		{ name: "Google Testing Blog", feed: "https://testing.googleblog.com/feeds/posts/default" },
		{ name: "GitHub Engineering", feed: "https://github.blog/engineering/feed/" },
	],
	design: [
		{ name: "Nielsen Norman Group", feed: "https://www.nngroup.com/feed/rss/" },
		{ name: "Smashing Magazine", feed: "https://www.smashingmagazine.com/feed/" },
	],
};

/** Which of our fields these roles belong to. Null when we have nothing for it. */
export function trackFor(roles: string[]): Track | null {
	for (const role of roles) {
		if (/\b(test|tester|testing|qa|sdet|quality)\b/i.test(role)) return "testing";
		if (/\b(engineer|developer|software|programmer|devops)\b/i.test(role)) {
			return "software";
		}
		if (/\b(design|designer|ux|ui)\b/i.test(role)) return "design";
	}
	return null;
}

export type Article = {
	id: string;
	title: string;
	source: string;
	url: string;
	published: string;
};

const TIMEOUT_MS = 8_000;
const MAX_AGE_MS = 45 * 86_400_000;
const PER_SOURCE = 4;

async function readText(url: string, maxChars: number) {
	const response = await fetch(url, {
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) throw new Error(`${response.status}`);
	return (await response.text()).slice(0, maxChars);
}

function tag(entry: string, ...names: string[]) {
	for (const name of names) {
		const found = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(
			entry,
		)?.[1];
		if (found) {
			const text = found.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
			return text.trim();
		}
	}
	return "";
}

const decode = (text: string) =>
	plainText(
		text.replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) =>
			String.fromCodePoint(Number.parseInt(code, hex ? 16 : 10)),
		),
	).replace(/\s+/g, " ");

/** The same site, or a part of it. */
function sameSite(url: string, feed: string) {
	try {
		const { protocol, hostname } = new URL(url);
		const home = new URL(feed).hostname.replace(/^www\./, "");
		return (
			protocol === "https:" &&
			(hostname.replace(/^www\./, "") === home || hostname.endsWith(`.${home}`))
		);
	} catch {
		return false;
	}
}

function parseFeed(xml: string, { name, feed }: Source, now: number) {
	const entries = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
	return entries
		.map((entry) => {
			const atom =
				/<link\b(?=[^>]*rel=["']alternate["'])[^>]*href=["']([^"']+)/i.exec(
					entry,
				) ?? /<link\b[^>]*href=["']([^"']+)/i.exec(entry);
			const time = Date.parse(tag(entry, "pubDate", "published", "updated"));
			return {
				title: decode(tag(entry, "title")),
				url: decode(tag(entry, "link") || (atom?.[1] ?? "")).replace(
					/^http:/,
					"https:",
				),
				time,
			};
		})
		.filter(
			({ title, url, time }) =>
				title &&
				title.length <= 160 &&
				sameSite(url, feed) &&
				time <= now &&
				now - time <= MAX_AGE_MS,
		)
		.sort((a, b) => b.time - a.time)
		.slice(0, PER_SOURCE)
		.map(({ title, url, time }) => ({
			title,
			url,
			source: name,
			published: new Date(time).toISOString(),
		}));
}

/** Newest first, a few from each source. Throws only when no source answered. */
export async function recentArticles(track: Track): Promise<Article[]> {
	const now = Date.now();
	const reads = await Promise.allSettled(
		SOURCES[track].map(async (source) =>
			parseFeed(await readText(source.feed, 2_000_000), source, now),
		),
	);
	const lists = reads.flatMap((read) =>
		read.status === "fulfilled" ? [read.value] : [],
	);
	if (!lists.length) throw new Error("No reading source answered");
	return lists
		.flat()
		.sort((a, b) => b.published.localeCompare(a.published))
		.map((article, index) => ({ id: `article-${index + 1}`, ...article }));
}

/** The picture an article shows when it is shared. The brief does without it. */
export async function coverOf(url: string): Promise<string | undefined> {
	try {
		const html = await readText(url, 300_000);
		const meta =
			/<meta\b(?=[^>]*(?:property|name)=["']og:image["'])[^>]*content=["']([^"']+)/i.exec(
				html,
			)?.[1];
		const image = meta && new URL(meta.replaceAll("&amp;", "&"), url);
		return image && image.protocol === "https:" ? image.href : undefined;
	} catch {
		return undefined;
	}
}
