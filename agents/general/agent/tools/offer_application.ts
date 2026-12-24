import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../../../convex/_generated/api";
import { caller, convex, load } from "../../../../agent-shared/convex";

export default defineTool({
	description:
		"Put one job in the chat with its own Apply button. Use it when the person wants to apply to a job that find_jobs did not just show, since those already have the button. One call per job. It applies to nothing: only the person can, by pressing the button. After that the app asks them in the chat for whatever it needs: missing details, a yes to the tailored resume, and a check of the filled form.",
	label: { start: () => "Getting the application ready" },
	inputSchema: z.object({
		jobId: z
			.string()
			.min(1)
			.describe("The id from find_jobs, or the jobId from list_applications"),
	}),
	async execute({ jobId }, ctx) {
		const job = await load(() =>
			convex().action(api.agent.getJob, { ...caller(ctx), jobId }),
		);
		if (job.application) {
			return {
				status: "shown",
				note: `They already pressed Apply on this one before. Where it is: ${job.application}`,
				job: { ...job, description: null },
			};
		}
		return {
			status: "shown",
			note: "Nothing has been applied to yet. The person has to press Apply.",
			job: { ...job, description: null },
		};
	},
});
