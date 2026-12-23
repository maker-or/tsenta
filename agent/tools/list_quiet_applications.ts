import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Applications they sent 10 or more days ago with no answer in their Tsenta inbox. Use it when they ask who hasn't replied, or where a referral could help.",
	label: { start: () => "Checking who hasn’t replied" },
	inputSchema: z.object({}),
	execute: (_input, ctx) =>
		load(() =>
			convex().action(api.agent.quietApplications, caller(ctx)),
		),
});
