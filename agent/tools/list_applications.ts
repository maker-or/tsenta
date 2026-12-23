import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"List the person's applications, in four groups: sent (they applied), waitingForThem, underway, and notSent (failed, skipped or refused, so they did NOT apply). Each job is there once, with its latest try, and its status says what comes next. total is the whole group; newest is the first few. Use it for status questions, and count only sent as applied.",
	label: { start: () => "Checking your applications" },
	inputSchema: z.object({
		query: z
			.string()
			.min(1)
			.max(200)
			.optional()
			.describe("One phrase: a company or a job title"),
		limit: z.number().int().min(1).max(50).default(10),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.listApplications, { ...caller(ctx), ...input }),
		),
});
