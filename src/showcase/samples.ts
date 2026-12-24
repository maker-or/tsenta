import type { JobMatch } from "@/components/dashboard-data";
import type { PastChat } from "@/components/past-chats";
import type { Application } from "@/components/use-applications";
import { parseJob } from "../../convex/lib/jobs";
import { compareResumes } from "../../convex/lib/resumeDiff";
import {
	JOBS,
	jobPosting,
	PERSONAL_INFORMATION,
	RESUME,
	tailoredResume,
} from "../../convex/lib/sandbox/data";

// The sandbox's made-up jobs and person, read the way the app reads real ones.
export const jobs: JobMatch[] = JOBS.map((job) =>
	parseJob(jobPosting(job, false, Date.now())),
)
	.filter((job) => job !== null)
	// The sandbox leaves these out, and the side panel shows them.
	.map((job) => ({ ...job, companyType: "Startup", companySize: "51-200" }));

export const longJob = (job: JobMatch): JobMatch => ({
	...job,
	title:
		"Senior Staff Frontend Engineer, Design Systems and Accessibility Platform (Contract to Hire)",
	companyName: "Lanternfield International Healthcare Scheduling Technologies",
	location: "San Francisco Bay Area, California +11",
});

export const applicationTo = (
	job: JobMatch,
	stage: Application["stage"],
): Application => ({
	id: `application-${job.id}`,
	jobId: job.id,
	title: job.title,
	companyName: job.companyName,
	stage,
	status: stage === "other" ? "In progress" : stage,
	pausesOnForm: true,
	never: null,
	why: null,
	settingsChanged: false,
});

const original = { personalInformation: PERSONAL_INFORMATION, ...RESUME };
const tailored = tailoredResume(PERSONAL_INFORMATION, JOBS[0], 0);

/** The app's own comparison of two made-up resumes. */
export const resumes = {
	some: () => compareResumes(original, tailored),
	none: () => compareResumes(original, original),
};

/** One for a job that isn't in the lists above. */
export const olderApplication = (
	title: string,
	companyName: string,
	stage: Application["stage"],
	never: Application["never"] = null,
): Application => ({
	...applicationTo(
		{ ...jobs[0], id: companyName.toLowerCase(), title, companyName },
		stage,
	),
	never,
});
// The ones that need the person are the oldest, so moving them up shows.
export const olderApplications = [
	olderApplication("Mobile Engineer", "Tidewell", "sent"),
	olderApplication("Web Developer", "Copper Lane", "sending"),
	olderApplication("UI Engineer", "Fernhill", "tailoring"),
	olderApplication("Frontend Developer", "Oakmere", "sent"),
	olderApplication("Software Engineer", "Bright Harbor", "sent"),
	olderApplication("Backend Engineer", "Larkspur", "skipped"),
	olderApplication("Platform Engineer", "Millstone", "failed"),
	olderApplication("Data Engineer", "Hollis & Reed", "other"),
	olderApplication("Design Technologist", "Juniper Works", "form"),
	olderApplication("Accessibility Engineer", "Clearwater", "resume"),
];

/** Below the open chat in the menu of past ones: one with each Mochi. */
export const EARLIER_CHATS: PastChat[] = [
	{
		chatId: "2",
		title: "Help me practise for my interview with Copperline.",
		agent: "interviews",
	},
	{
		chatId: "3",
		title: "Who at Quillstone could refer me for Design Engineer?",
		agent: "connections",
	},
	{ chatId: "4", title: "Is the Pebble & Oak posting worth my time?" },
];
