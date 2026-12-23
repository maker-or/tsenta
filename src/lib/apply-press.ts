// What pressing a job's Apply button in the chat sends to Mochi, shared by the browser
// and the agent's channel. The id goes along as a second part of the message, which
// is saved with it: two jobs can have the same title and company, and typing the same
// words is not a press. The person's yes itself is recorded by the server, not here.
import type { JobMatch } from "@/components/dashboard-data";

const PRESS = /^\[Apply button, job id: (.+)\]$/;

type Part = { type: string; text?: string };

/** A job in words, with its place when another one shares its title and company. */
export function jobName(job: JobMatch, others: Iterable<JobMatch>) {
	const isTwin = [...others].some(
		(other) =>
			other.id !== job.id &&
			other.title === job.title &&
			other.companyName === job.companyName,
	);
	const place = isTwin && job.location ? ` (${job.location})` : "";
	return `${job.title} at ${job.companyName}${place}`;
}

/** What the person asks Mochi when a job turns out to be one they can't apply to. */
export const similarJobs = (job: JobMatch) =>
	`Show me jobs similar to ${job.title} at ${job.companyName}`;

export function pressMessage(job: JobMatch, others: Iterable<JobMatch>) {
	return [
		{ type: "text" as const, text: `Apply to ${jobName(job, others)}` },
		{ type: "text" as const, text: `[Apply button, job id: ${job.id}]` },
	];
}

/** The job whose button sent this message, or null if it was typed. */
export function pressedJobId(message: unknown): string | null {
	// Typed messages have one part, whatever they say.
	if (!Array.isArray(message) || message.length !== 2) return null;
	const [, last] = message as Part[];
	return (last.type === "text" && PRESS.exec(last.text ?? "")?.[1]) || null;
}
