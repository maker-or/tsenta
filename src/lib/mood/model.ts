// Runs the trained trees. Each mood has its own small set and gets a score from 0 to 1.

export type Mood = "confused" | "frustrated" | "lost";
export type Reading = { mood: Mood | null; scores: Record<Mood, number> };

/** One tree, as lists by node: feature (-1 is a leaf), split or value, left and right. */
type Tree = { f: number[]; v: number[]; l: number[]; r: number[] };
export type MoodModel = {
	version: string;
	features: string[];
	moods: Record<Mood, { base: number; line: number; trees: Tree[] }>;
};

const MOODS: Mood[] = ["confused", "frustrated", "lost"];

function valueOf(tree: Tree, x: number[]) {
	let i = 0;
	while (tree.f[i] >= 0) i = x[tree.f[i]] <= tree.v[i] ? tree.l[i] : tree.r[i];
	return tree.v[i];
}

/** The mood furthest over its own line, or null when none is: all is well, or unclear. */
export function predict(model: MoodModel, x: number[]): Reading {
	const scores = {} as Reading["scores"];
	let mood: Mood | null = null;
	let furthest = -1;
	for (const name of MOODS) {
		const { base, line, trees } = model.moods[name];
		const sum = trees.reduce((total, tree) => total + valueOf(tree, x), base);
		const score = 1 / (1 + Math.exp(-sum));
		scores[name] = score;
		const over = (score - line) / (1 - line);
		if (score >= line && over > furthest) {
			furthest = over;
			mood = name;
		}
	}
	return { mood, scores };
}
