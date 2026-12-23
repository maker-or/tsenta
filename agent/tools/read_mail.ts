import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Read one message from their Tsenta inbox in full. Use it before you help with an interview, an assessment, an offer or a reply.",
	label: { start: () => "Reading the mail" },
	inputSchema: z.object({
		messageId: z.string().min(1).describe("The id from list_mail"),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.readMail, { ...caller(ctx), ...input }),
		),
});
