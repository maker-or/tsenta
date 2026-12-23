import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"The person's first name, to sign an email they will send.",
	label: { start: () => "Checking your name" },
	inputSchema: z.object({}),
	execute: (_input, ctx) =>
		load(() =>
			convex().action(api.agent.getFirstName, caller(ctx)),
		),
});
