import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Read a summary of the person's résumé and target roles. Use it to explain why a job fits. A null summary means they haven't added a résumé on Tsenta yet.",
	label: { start: () => "Checking your profile" },
	inputSchema: z.object({}),
	execute: (_input, ctx) =>
		load(() => convex().action(api.agent.getProfile, caller(ctx))),
});
