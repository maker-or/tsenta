import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../../../convex/_generated/api";
import { caller, convex, load } from "../../../../agent-shared/convex";

export default defineTool({
	description:
		"Find open jobs for the person, best match first. Leave every filter out to get their top matches. Jobs they already applied to, are applying to now, or passed on are left out: use list_applications for the first two. pay says whose number it is. matchScore is 0 to 100; don't compare scores from a search with scores from an unfiltered list. Returns no description: use get_job for that.",
	label: { start: () => "Finding jobs" },
	inputSchema: z.object({
		search: z
			.string()
			.optional()
			.describe('Job title words, separated by "|" for any of: "react|frontend"'),
		datePosted: z
			.enum(["24h", "7d", "14d", "30d", "all"])
			.optional()
			.describe("How recent. Defaults to 7d. Go wider if nothing is found."),
		jobTypes: z
			.array(z.enum(["INTERNSHIP", "ENTRY_LEVEL", "MID_LEVEL", "EXPERIENCED"]))
			.optional(),
		workplaceTypes: z.array(z.enum(["REMOTE", "HYBRID", "ONSITE"])).optional(),
		locations: z
			.array(z.string().regex(/^(country|state|city):.+/))
			.optional()
			.describe('Any of these places: "country:US", "state:CA", "city:Austin"'),
		limit: z.number().int().min(1).max(20).default(10),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.findJobs, { ...caller(ctx), ...input }),
		),
});
