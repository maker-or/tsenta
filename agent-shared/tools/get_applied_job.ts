import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../convex";

export default defineTool({
	description:
		"Read the posting of a job they already applied to, by company: what the company does, the work, the requirements and pay. Use it before you help with an interview, an assessment or a note to someone there. job is null when it can't be told which posting it was.",
	label: { start: () => "Reading the posting" },
	inputSchema: z.object({
		company: z.string().min(1).max(200),
		role: z
			.string()
			.min(1)
			.max(200)
			.optional()
			.describe("The job title they applied to, if you know it"),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.getAppliedJob, { ...caller(ctx), ...input }),
		),
});
