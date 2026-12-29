import { defineTool } from "eve/tools";
import { z } from "zod";
import { MOCHI_AGENTS } from "../../src/lib/mochi-agents";
import { mochiNow } from "../mochi-now";

export default defineTool({
	description:
		"Hand this chat to the Mochi who does what the person wants now. The conversation goes along, and your instructions and tools change right after it. Call this first, without writing anything before it, then carry on with what they asked.",
	inputSchema: z.object({
		to: z
			.enum(MOCHI_AGENTS)
			.describe(
				"interviews: practise or prepare one. connections: find someone who could refer them, and write to them. general: everything else.",
			),
	}),
	execute({ to }) {
		mochiNow.update(() => to);
		return {
			now: to,
			note: "Your instructions and tools are the ones for this now. Start on what they asked, without greeting them or saying that anything changed.",
		};
	},
});
