import { ConvexError } from "convex/values";
import { type AuthFn, extractBearerToken } from "eve/channels/auth";
import { defaultEveAuth, eveChannel } from "eve/channels/eve";
import { api } from "../../convex/_generated/api";
import { isGreetingId, MOCHI_GREETINGS } from "../../src/lib/mochi-greetings";
import { agentSecret, convex } from "../lib/convex";

// The browser sends the same session token it uses for Convex. There is no
// localDev() here on purpose: it would let one person open another's chat.
const appSession: AuthFn<Request> = async (request) => {
	const sessionToken = extractBearerToken(request.headers.get("authorization"));
	if (!sessionToken) return null;
	try {
		const userId = await convex().action(api.agent.identify, {
			secret: agentSecret(),
			sessionToken,
		});
		return {
			attributes: {},
			authenticator: "tsenta-session",
			principalId: userId,
			principalType: "user",
		};
	} catch (error) {
		if (error instanceof ConvexError) return null;
		throw error;
	}
};

/** The greeting this chat opened with, when the browser says it showed one. */
function shownGreeting(context: unknown) {
	const id =
		context && typeof context === "object" && "greeting" in context
			? context.greeting
			: undefined;
	return isGreetingId(id) ? id : undefined;
}

/** The message is the app's own, sent because they pressed a job's Apply button. */
function pressedApply(context: unknown) {
	return (
		!!context &&
		typeof context === "object" &&
		"pressedApply" in context &&
		context.pressedApply === true
	);
}

const PRESSED_APPLY =
	"From the app: they pressed the Apply button for the job in this message, and the app is now working on it. The button and the job are already on their screen, so use no tools and don't mention the button. Say in one short sentence that you are on it, and that they will check everything before it is sent. It has not been sent yet.";

export default eveChannel({
	auth: [appSession],
	onMessage(ctx) {
		const auth = defaultEveAuth(ctx);
		const greeting = shownGreeting(ctx.eve.clientContext);
		// Nothing else a browser sends as context reaches the model. The words are
		// our own: the browser only says which greeting, and that Apply was pressed.
		return {
			auth,
			clientContext: pressedApply(ctx.eve.clientContext)
				? [PRESSED_APPLY]
				: [],
			history: greeting && [
				{
					id: greeting,
					role: "assistant",
					text: MOCHI_GREETINGS[greeting](""),
				},
			],
		};
	},
});
