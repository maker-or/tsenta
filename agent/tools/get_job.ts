import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Read one job posting in full: description, pay, requirements and sponsorship. Use it before explaining a job or how well it fits.",
	label: { start: () => "Reading the posting" },
	inputSchema: z.object({
		jobId: z
			.string()
			.min(1)
			.describe("The id from find_jobs, or the jobId from list_applications"),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.getJob, { ...caller(ctx), ...input }),
		),
});
