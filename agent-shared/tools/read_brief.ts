import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../convex";

export default defineTool({
	description:
		"Read the morning brief the app made for them, the same one as on their home page. madeOn is its day, which can be before today. prepare is what employers asked for in the mail, search is where to look today, quiet is applications nobody had answered by then, and reading is articles in their field. unchecked lists the parts that didn't load: never say there is nothing in those. Null means there is no brief yet: one is made each morning at 8.",
	label: { start: () => "Checking your brief" },
	inputSchema: z.object({}),
	execute: (_input, ctx) =>
		load(() => convex().action(api.agent.readBrief, caller(ctx))),
});
