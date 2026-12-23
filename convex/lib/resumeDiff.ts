// What Tsenta changed in a tailored resume. Tsenta sends both versions and no
// comparison, so it is worked out here.
import { asRecord, asRecords, asString } from "./parse";

/** Part of a line: kept, added or removed. */
export type Piece = { text: string; change: "same" | "added" | "removed" };
export type ResumeLine = {
	pieces: Piece[];
	change: "same" | "added" | "removed" | "edited" | "reordered";
};
export type ResumeEntry = {
	heading: string | null;
	detail: string | null;
	/** Left off this resume: hidden, or gone. */
	leftOut: boolean;
	added: boolean;
	/** What changed in the heading and detail above, which show the new text. */
	headings: ResumeLine[];
	lines: ResumeLine[];
};
export type ResumeView = {
	sections: { title: string; entries: ResumeEntry[] }[];
	changes: number;
};

type Entry = {
	key: string;
	heading: string | null;
	detail: string | null;
	hidden: boolean;
	lines: string[];
	/** A list where order matters less than what is in it. */
	list?: boolean;
};
type Section = { title: string; entries: Entry[] };

const strings = (value: unknown) =>
	(Array.isArray(value) ? value : [value])
		.map(asString)
		.filter((item) => item !== null);
const join = (separator: string, ...parts: unknown[]) =>
	parts.map(asString).filter(Boolean).join(separator) || null;

function entriesOf(
	value: unknown,
	heading: string[],
	detail: string[],
	lines: string[],
): Entry[] {
	return asRecords(value).map((item, index) => ({
		key: asString(item.id) ?? String(index),
		heading: join(" · ", ...heading.map((name) => item[name])),
		detail: join(" · ", ...detail.map((name) => item[name])),
		hidden: item.hidden === true,
		lines: lines.flatMap((name) => strings(item[name])),
	}));
}

/** A resume in reading order. Reads the layout of get-resume-profile's `data`. */
function readResume(raw: Record<string, unknown>): Section[] {
	const person = asRecord(raw.personalInformation) ?? {};
	return [
		{
			title: "Summary",
			entries: [
				{
					key: "summary",
					heading: null,
					detail: null,
					hidden: false,
					lines: [...strings(person.title), ...strings(person.summary)],
				},
			],
		},
		{
			title: "Experience",
			entries: entriesOf(
				raw.workExperience,
				["role", "company"],
				["startDate", "endDate", "location"],
				["summary", "responsibilities", "achievements"],
			).map((entry, index) => {
				// Consulting work keeps its bullets one level down.
				const item = asRecords(raw.workExperience)[index];
				const more = asRecords(item.engagements)
					.filter((engagement) => engagement.hidden !== true)
					.flatMap((engagement) => [
						...strings(engagement.title),
						...strings(engagement.bullets),
					]);
				return { ...entry, lines: [...entry.lines, ...more] };
			}),
		},
		{
			title: "Projects",
			entries: entriesOf(
				raw.projects,
				["title"],
				["startDate", "endDate"],
				["details", "description"],
			),
		},
		{
			title: "Education",
			entries: entriesOf(
				raw.education,
				["degree", "major", "university"],
				["startDate", "endDate", "gpa"],
				["honors", "details"],
			),
		},
		{
			title: "Skills",
			entries: asRecords(raw.skillCategories).map((item, index) => ({
				key: asString(item.id) ?? String(index),
				heading: asString(item.name),
				detail: null,
				hidden: item.hidden === true,
				lines: strings(item.skills),
				list: true,
			})),
		},
		{
			title: "Certifications",
			entries: entriesOf(
				raw.certifications,
				["name", "issuingOrganization"],
				["issueDate"],
				[],
			),
		},
		...asRecords(raw.customSections ?? raw.additionalSections).map(
			(section, index) => ({
				title: asString(section.title) ?? `More ${index + 1}`,
				entries: [
					...entriesOf(
						section.items,
						["title", "subtitle"],
						["startDate", "endDate"],
						["details"],
					),
					...(strings(section.bullets).length
						? [
								{
									key: "bullets",
									heading: null,
									detail: null,
									hidden: false,
									lines: strings(section.bullets),
								},
							]
						: []),
				],
			}),
		),
	];
}

/** The longest run of items both lists have, in order, as index pairs. */
function common<T>(before: T[], after: T[]): [number, number][] {
	const lengths = Array.from({ length: before.length + 1 }, () =>
		new Array<number>(after.length + 1).fill(0),
	);
	for (let i = before.length - 1; i >= 0; i--) {
		for (let j = after.length - 1; j >= 0; j--) {
			lengths[i][j] =
				before[i] === after[j]
					? lengths[i + 1][j + 1] + 1
					: Math.max(lengths[i + 1][j], lengths[i][j + 1]);
		}
	}
	const pairs: [number, number][] = [];
	let i = 0;
	let j = 0;
	while (i < before.length && j < after.length) {
		if (before[i] === after[j]) pairs.push([i++, j++]);
		else if (lengths[i + 1][j] >= lengths[i][j + 1]) i++;
		else j++;
	}
	return pairs;
}

function comparePieces(
	before: string[],
	after: string[],
	separator: string,
): Piece[] {
	const pieces: Piece[] = [];
	const add = (items: string[], change: Piece["change"]) => {
		if (!items.length) return;
		const last = pieces.at(-1);
		const text = items.join(separator);
		if (last?.change === change) last.text += separator + text;
		else pieces.push({ text, change });
	};
	let i = 0;
	let j = 0;
	for (const [nextI, nextJ] of [
		...common(before, after),
		[before.length, after.length],
	]) {
		add(before.slice(i, nextI), "removed");
		add(after.slice(j, nextJ), "added");
		add(before.slice(nextI, nextI + 1), "same");
		i = nextI + 1;
		j = nextJ + 1;
	}
	return pieces;
}

const words = (line: string) => line.split(/\s+/).filter(Boolean);

/** How much two lines share, 0 to 1. */
function likeness(before: string, after: string) {
	const [a, b] = [words(before), words(after)];
	return (2 * common(a, b).length) / (a.length + b.length || 1);
}

const whole = (text: string, change: Piece["change"]): ResumeLine => ({
	pieces: [{ text, change }],
	change,
});

function compareLines(before: string[], after: string[]): ResumeLine[] {
	// Pair equal lines first, then each changed line with the closest one left.
	const match = new Map(common(before, after).map(([i, j]) => [j, i]));
	const free = new Set(before.keys());
	for (const i of match.values()) free.delete(i);
	for (const [j, line] of after.entries()) {
		if (match.has(j)) continue;
		let best = -1;
		let score = 0.4;
		for (const i of free) {
			const next = likeness(before[i], line);
			if (next > score) [best, score] = [i, next];
		}
		if (best < 0) continue;
		match.set(j, best);
		free.delete(best);
	}
	return [
		...after.map((line, j): ResumeLine => {
			const i = match.get(j);
			if (i === undefined) return whole(line, "added");
			if (before[i] === line) return whole(line, "same");
			return {
				pieces: comparePieces(words(before[i]), words(line), " "),
				change: "edited",
			};
		}),
		...[...free].map((i) => whole(before[i], "removed")),
	];
}

function compareList(before: string[], after: string[]): ResumeLine[] {
	const added = after.filter((item) => !before.includes(item));
	const removed = before.filter((item) => !after.includes(item));
	if (!added.length && !removed.length) {
		const same = before.join() === after.join();
		return [
			{
				pieces: [{ text: after.join(", "), change: "same" }],
				change: same ? "same" : "reordered",
			},
		];
	}
	// In the new resume's order. Each comma belongs to the item before it, so the
	// list still reads right without the removed ones, which come last.
	const pieces: Piece[] = [];
	for (const [index, item] of after.entries()) {
		const change = added.includes(item) ? "added" : "same";
		const text = index < after.length - 1 ? `${item},` : item;
		const last = pieces.at(-1);
		if (last?.change === change) last.text += ` ${text}`;
		else pieces.push({ text, change });
	}
	if (removed.length) {
		pieces.push({ text: removed.join(", "), change: "removed" });
	}
	return [{ pieces, change: "edited" }];
}

/**
 * Whether the tailored resume's layout is one we can read. If the original has jobs
 * or schools and this seems to have none, they moved: it isn't an empty resume.
 */
export function isReadable(
	original: Record<string, unknown>,
	tailored: Record<string, unknown>,
) {
	const hasText = (sections: Section[]) =>
		sections.some(({ entries }) =>
			entries.some(({ heading, lines }) => heading || lines.length),
		);
	const [, ...before] = readResume(original);
	const [summary, ...after] = readResume(tailored);
	return hasText(before) ? hasText(after) : hasText([summary, ...after]);
}

export function compareResumes(
	original: Record<string, unknown>,
	tailored: Record<string, unknown>,
): ResumeView {
	const before = readResume(original);
	const after = readResume(tailored);
	const titles = [...new Set([...after, ...before].map(({ title }) => title))];
	let changes = 0;
	const sections = titles.map((title) => {
		const old = before.find((item) => item.title === title)?.entries ?? [];
		const next = after.find((item) => item.title === title)?.entries ?? [];
		const entries: ResumeEntry[] = [];
		for (const entry of next) {
			const was = old.find(({ key }) => key === entry.key);
			// Off both versions: there is nothing to say about it.
			if (entry.hidden && (!was || was.hidden)) continue;
			const { heading, detail } = entry;
			const added = !entry.hidden && (!was || was.hidden);
			const lines =
				entry.hidden || added || !was
					? entry.lines.map((line) => whole(line, "same"))
					: entry.list
						? compareList(was.lines, entry.lines)
						: compareLines(was.lines, entry.lines);
			const headings =
				was && !added && !entry.hidden
					? [
							[was.heading, heading],
							[was.detail, detail],
						]
							.filter(([a, b]) => a !== b)
							.map(([a, b]) => ({
								pieces: comparePieces(words(a ?? ""), words(b ?? ""), " "),
								change: "edited" as const,
							}))
					: [];
			entries.push({
				heading,
				detail,
				leftOut: entry.hidden,
				added,
				headings,
				lines,
			});
		}
		for (const entry of old) {
			if (entry.hidden || next.some(({ key }) => key === entry.key)) continue;
			entries.push({
				heading: entry.heading,
				detail: entry.detail,
				leftOut: true,
				added: false,
				headings: [],
				lines: entry.lines.map((line) => whole(line, "same")),
			});
		}
		for (const entry of entries) {
			changes +=
				entry.leftOut || entry.added
					? 1
					: entry.headings.length +
						entry.lines.filter((line) => line.change !== "same").length;
		}
		return { title, entries };
	});
	return { sections: sections.filter((item) => item.entries.length), changes };
}
