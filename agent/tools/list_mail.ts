import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"List recent mail from employers in the person's Tsenta inbox, newest first, without the full text: interviews, assessments, offers, rejections, recruiter messages and receipts. Search with a company name to see whether one has answered. A receipt (ACKNOWLEDGMENT) is not an answer. Read one in full with read_mail.",
	label: { start: () => "Checking your mail" },
	inputSchema: z.object({
		query: z
			.string()
			.min(1)
			.max(120)
			.optional()
			.describe("One phrase: a company or a topic"),
		sinceDays: z.number().int().min(1).max(365).default(30),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.listMail, { ...caller(ctx), ...input }),
		),
});
