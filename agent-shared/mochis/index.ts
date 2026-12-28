// The three Mochis someone can talk to: what each is told, and the only tools each has.
// Every agent in agents/ holds all three, since they hand a chat to each other. eve asks
// for both again before every model call, so a switch counts within the same reply.
import { defineDynamic, defineInstructions } from "eve/instructions";
import { defineDynamic as defineDynamicTools } from "eve/tools";
import { MOCHI_AGENTS, type MochiAgent } from "../../src/lib/mochi-agents";
import { mochiNow } from "../mochi-now";
import find_contact_email from "../tools/find_contact_email";
import find_contacts from "../tools/find_contacts";
import find_jobs from "../tools/find_jobs";
import get_applied_job from "../tools/get_applied_job";
import get_first_name from "../tools/get_first_name";
import get_job from "../tools/get_job";
import get_profile from "../tools/get_profile";
import list_applications from "../tools/list_applications";
import list_mail from "../tools/list_mail";
import list_quiet_applications from "../tools/list_quiet_applications";
import offer_application from "../tools/offer_application";
import read_brief from "../tools/read_brief";
import read_mail from "../tools/read_mail";
import save_note from "../tools/save_note";
import show_form from "../tools/show_form";
import switch_mochi from "../tools/switch_mochi";
import connections from "./connections.md?raw";
import general from "./general.md?raw";
import interviews from "./interviews.md?raw";

const everyone = {
	get_applied_job,
	get_job,
	get_profile,
	list_applications,
	list_mail,
	read_brief,
	read_mail,
	switch_mochi,
};

const MOCHIS = {
	general: {
		instructions: general,
		tools: {
			...everyone,
			find_jobs,
			list_quiet_applications,
			offer_application,
			show_form,
		},
	},
	interviews: { instructions: interviews, tools: everyone },
	connections: {
		instructions: connections,
		tools: {
			...everyone,
			find_contact_email,
			find_contacts,
			get_first_name,
			list_quiet_applications,
			save_note,
		},
	},
};

/** Which Mochi a model call was for, by the instructions it was given. */
export const mochiTold = (instructions: string) =>
	MOCHI_AGENTS.find((name) =>
		instructions.includes(MOCHIS[name].instructions.trim()),
	);

/** `opened` is the Mochi the chat was opened with. */
export const mochiInstructions = (opened: MochiAgent) =>
	defineDynamic(() =>
		defineInstructions({
			content: MOCHIS[mochiNow.get() ?? opened].instructions,
		}),
	);

export const mochiTools = (opened: MochiAgent) =>
	defineDynamicTools(() => MOCHIS[mochiNow.get() ?? opened].tools);
