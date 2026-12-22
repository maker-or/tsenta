import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"List the person's applications sent through Tsenta, newest first, with how many are in each state. Use it for status questions.",
	label: { start: () => "Checking your applications" },
	inputSchema: z.object({
		filter: z
			.enum(["all", "submitted", "in_flight", "needs", "failed", "skipped"])
			.optional()
			.describe('"needs" means waiting on the person'),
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
