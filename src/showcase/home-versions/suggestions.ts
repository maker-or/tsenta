import { useAskAgent } from "@/components/agent-prompt";
import { useJobs } from "@/components/dashboard-data";
import type { Suggestion } from "@/components/job-search-composer";
import { type Applications, canApply } from "@/components/use-applications";

/**
 * What they could say first, in their own words. Nothing was said before these, so
 * none may sound like an answer.
 */
export function useSuggestions(applications: Applications): Suggestion[] {
	const jobs = useJobs();
	const ask = useAskAgent();
	const { passed, rows, select, stateOf } = applications;
	const best = rows
		? jobs
				.filter(({ id }) => !passed.includes(id) && canApply(stateOf(id).stage))
				.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))[0]
		: undefined;
	const asking = (text: string) => ({ text, onPress: () => ask(text) });
	return [
		best
			? { text: "Which job fits me best?", onPress: () => select(best.id) }
			: asking("What should I do next?"),
		asking("Find me something new"),
		asking("Get me ready for interviews"),
	];
}
