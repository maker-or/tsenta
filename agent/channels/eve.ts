import { ConvexError } from "convex/values";
import { type AuthFn, extractBearerToken } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";
import { api } from "../../convex/_generated/api";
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

export default eveChannel({ auth: [appSession] });
