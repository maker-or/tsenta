import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Read a summary of the person's resume and target roles. Use it to explain why a job fits. A null summary means they haven't added a resume on Tsenta yet.",
	label: { start: () => "Checking your profile" },
	inputSchema: z.object({}),
	execute: (_input, ctx) =>
		load(() => convex().action(api.agent.getProfile, caller(ctx))),
});
