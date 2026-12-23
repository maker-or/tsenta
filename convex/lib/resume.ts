import { asRecord, asRecords, asString } from "./parse";
import type { tsentaFor } from "./tsenta";

/** The person's default resume as Tsenta holds it, or null if there is none. */
export async function defaultResume(
	callTool: Awaited<ReturnType<typeof tsentaFor>>,
) {
	const list = await callTool("list-resume-profiles");
	const profiles = Object.values(list).flatMap(asRecords);
	const profile =
		profiles.find((item) => item.isDefault === true) ?? profiles[0];
	const id = asString(profile?.id) ?? asString(profile?.resumeProfileId);
	if (!id) return null;
	const resume = await callTool("get-resume-profile", { resumeProfileId: id });
	return asRecord(resume.data) ?? resume;
}
