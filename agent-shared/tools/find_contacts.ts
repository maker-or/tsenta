import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../convex";

export default defineTool({
	description:
		"Find people at ONE company who could refer them or answer about the role: recruiters, the hiring team, and people who share a past employer or school with them. Only for a company they asked about: a new company uses one of the few lookups they have each day. It brings the work emails that cost nothing extra. The first three show in the chat as cards they choose from, so stop after this and let them choose. recommended is the best one. job is the posting they applied to there, to write from. Contacts nobody.",
	label: { start: () => "Finding the right person" },
	inputSchema: z
		.object({
			company: z
				.string()
				.min(1)
				.max(200)
				.optional()
				.describe("The company, by name or website. Leave out with applicationId."),
			applicationId: z
				.string()
				.min(1)
				.optional()
				.describe("A sent application, from list_quiet_applications."),
			role: z
				.string()
				.min(1)
				.max(200)
				.optional()
				.describe("The job title they applied to there, if you know it"),
		})
		.refine(
			(input) => (input.company === undefined) !== (input.applicationId === undefined),
			"Give exactly one of company and applicationId.",
		),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.findContacts, { ...caller(ctx), ...input }),
		),
});
