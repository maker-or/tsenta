import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, httpAction } from "./_generated/server";
import {
	readSandboxToken,
	SANDBOX_PATH,
	TOOLS_PATH,
} from "./lib/sandbox/access";

const http = httpRouter();
const prefix = `${SANDBOX_PATH}${TOOLS_PATH}`;

// The Tsenta stand-in, at the same paths as Tsenta after SANDBOX_PATH.
http.route({
	pathPrefix: prefix,
	method: "POST",
	handler: httpAction(async (ctx, request) => {
		if (env.TSENTA_MODE !== "sandbox") {
			return new Response("Not found", { status: 404 });
		}
		const token = request.headers.get("Authorization")?.replace("Bearer ", "");
		const userId: Id<"users"> | null = await readSandboxToken(token);
		if (!userId) {
			return Response.json(
				{
					error: "invalid_token",
					error_description: "The access token is missing, invalid or expired.",
				},
				{ status: 401 },
			);
		}
		let input: unknown;
		try {
			input = await request.json();
		} catch {
			return Response.json(
				{ error: "invalid_input", message: "The body isn’t JSON.", issues: [] },
				{ status: 400 },
			);
		}
		const tool = new URL(request.url).pathname.slice(prefix.length);
		const { status, body } = await ctx.runMutation(internal.sandbox.callTool, {
			userId,
			tool,
			input,
		});
		return Response.json(body, { status });
	}),
});

export default http;
