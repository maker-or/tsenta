import { defineTool } from "eve/tools";
import { z } from "zod";
import { api } from "../../convex/_generated/api";
import { caller, convex, load } from "../lib/convex";

export default defineTool({
	description:
		"Save a note to one person from find_contacts. It shows in the chat as a card they can copy, and open in their email or on LinkedIn. It sends nothing: only they can. Save again to change it. email: 3 to 5 sentences with a subject, naming the role they applied for and one true reason to write to this person, signed with their first name from get_first_name. linkedin: start with \"Hi <first name>,\", one true reason, 120 to 150 characters in all, ending with \"Open to connecting?\", and no signature. Write as the person, plainly. Never invent a shared past, a fact or a result, and leave no placeholder like [Name].",
	label: { start: () => "Writing the note" },
	inputSchema: z.object({
		contactId: z.string().min(1).describe("From find_contacts"),
		channel: z
			.enum(["email", "linkedin"])
			.describe("email only when their email is verified"),
		subject: z.string().min(1).max(200).optional().describe("For email"),
		message: z.string().min(1).max(5000),
	}),
	execute: (input, ctx) =>
		load(() =>
			convex().action(api.agent.saveNote, { ...caller(ctx), ...input }),
		),
});
