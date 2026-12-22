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

export default eveChannel({
	auth: [appSession],
	onMessage(ctx) {
		const auth = defaultEveAuth(ctx);
		const greeting = shownGreeting(ctx.eve.clientContext);
		// Nothing else a browser sends as context reaches the model. The greeting
		// itself is our own text: the browser only says which one.
		return {
			auth,
			clientContext: [],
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
