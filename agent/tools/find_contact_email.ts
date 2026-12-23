import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Look up the work email of one person from find_contacts. Use it once, for the person you are about to write to, when their emailStatus is not_checked. It uses one of the few lookups they have each day. If the email is unavailable, write a LinkedIn note.",
	label: { start: () => "Looking for an email" },
	inputSchema: z.object({
		contactId: z.string().min(1).describe("From find_contacts"),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.findContactEmail, { ...caller(ctx), ...input }),
		),
});
