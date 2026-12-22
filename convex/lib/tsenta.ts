// The only file that talks to Tsenta. API reference: https://tsenta.com/agents.md
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { type ActionCtx, env } from "../_generated/server";
import { decryptSecret, encryptSecret } from "./crypto";
import { appError } from "./errors";
import { asRecord, asString } from "./parse";

const API = "https://api.tsenta.com";
const TIMEOUT_MS = 25_000;
const EXPIRY_MARGIN_MS = 60_000;

/**
 * Tools the app may run. All of them only read. Anything that acts for the user
 * (apply, approve, reply) must not be added here: it needs its own path that
 * checks the user's recorded approval first.
 */
type ReadTool =
	| "get-application-balance"
	| "get-job-details"
	| "get-job-recommendations"
	| "get-matching-profile-summary"
	| "get-resume-profile"
	| "list-applications"
	| "list-resume-profiles"
	| "list-tracked-applications";

const secretContext = (userId: Id<"users">, field: string) =>
	`${userId}:${field}`;

async function request(path: string, init: RequestInit) {
	let response: Response;
	try {
		response = await fetch(`${API}${path}`, {
			...init,
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
	} catch {
		throw appError(
			"unavailable",
			"Tsenta didn’t respond. Check back in a moment.",
		);
	}
	const text = await response.text();
	let body: Record<string, unknown> = {};
	try {
		body = asRecord(JSON.parse(text)) ?? {};
	} catch {
		// Not JSON, such as a gateway error page. The status decides what happens.
	}
	return { status: response.status, ok: response.ok, body };
}

const postJson = (path: string, body: unknown, accessToken?: string) =>
	request(path, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(accessToken && { Authorization: `Bearer ${accessToken}` }),
		},
		body: JSON.stringify(body),
	});

function tsentaError(body: Record<string, unknown>, fallback: string) {
	return appError("tsenta", asString(body.message) ?? fallback);
}

export async function startSignup(email: string) {
	const { ok, body } = await postJson("/api/v1/agent-signup/start", {
		email,
		agent_name: "Tsenta career agent",
	});
	const signupId = asString(body.signup_id);
	if (!ok || !signupId) {
		throw tsentaError(body, "Couldn’t send a code. Try again in a moment.");
	}
	return {
		signupId,
		sentTo: asString(body.sent_to) ?? email,
		expiresInMs: Number(body.expires_in ?? 600) * 1000,
	};
}

export async function verifySignup(signupId: string, code: string) {
	const { ok, body } = await postJson("/api/v1/agent-signup/verify", {
		signup_id: signupId,
		code,
	});
	if (!ok) {
		if (body.error === "code_expired") {
			throw appError("code_expired", "That code expired. Send a new one.");
		}
		throw tsentaError(body, "Couldn’t check that code. Try again.");
	}
	const accessToken = asString(body.access_token);
	const refreshToken = asString(body.refresh_token);
	const clientId = asString(body.client_id);
	if (!accessToken || !refreshToken || !clientId) {
		throw appError("tsenta", "Tsenta’s sign-in reply was incomplete.");
	}
	return {
		accessToken,
		refreshToken,
		clientId,
		expiresInSeconds: Number(body.expires_in ?? 3600),
	};
}

export async function encryptCredentials(
	userId: Id<"users">,
	tokens: Awaited<ReturnType<typeof verifySignup>>,
) {
	const encrypt = (value: string, field: string) =>
		encryptSecret(
			env.TOKEN_ENCRYPTION_KEY,
			value,
			secretContext(userId, field),
		);
	return {
		accessTokenEncrypted: await encrypt(tokens.accessToken, "access"),
		refreshTokenEncrypted: await encrypt(tokens.refreshToken, "refresh"),
		clientIdEncrypted: await encrypt(tokens.clientId, "client"),
		accessTokenExpiresAt: Date.now() + tokens.expiresInSeconds * 1000,
	};
}

/** Runs tools as one user, refreshing the hourly access token when needed. */
export async function tsentaFor(ctx: ActionCtx, userId: Id<"users">) {
	const reconnect = () =>
		appError("reconnect", "Your Tsenta connection ended. Sign in again.");
	const connection = await ctx.runQuery(internal.store.getConnection, {
		userId,
	});
	if (!connection) throw reconnect();

	const decrypt = (value: string, field: string) =>
		decryptSecret(
			env.TOKEN_ENCRYPTION_KEY,
			value,
			secretContext(userId, field),
		);

	async function disconnect(): Promise<never> {
		await ctx.runMutation(internal.store.disconnect, {
			connectionId: connection!._id,
			refreshTokenEncrypted: connection!.refreshTokenEncrypted,
		});
		throw reconnect();
	}

	async function refresh(): Promise<string> {
		const refreshToken = await decrypt(
			connection!.refreshTokenEncrypted,
			"refresh",
		);
		const clientId = await decrypt(connection!.clientIdEncrypted, "client");
		const { ok, body } = await request("/oauth/token", {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				grant_type: "refresh_token",
				refresh_token: refreshToken,
				client_id: clientId,
			}).toString(),
		});
		if (body.error === "invalid_grant") return await disconnect();
		const accessToken = asString(body.access_token);
		if (!ok || !accessToken) {
			throw appError("unavailable", "Couldn’t reconnect to Tsenta. Try again.");
		}
		const { accessTokenEncrypted, refreshTokenEncrypted, accessTokenExpiresAt } =
			await encryptCredentials(userId, {
				accessToken,
				refreshToken: asString(body.refresh_token) ?? refreshToken,
				clientId,
				expiresInSeconds: Number(body.expires_in ?? 3600),
			});
		await ctx.runMutation(internal.store.saveRefreshedTokens, {
			connectionId: connection!._id,
			accessTokenEncrypted,
			refreshTokenEncrypted,
			accessTokenExpiresAt,
		});
		return accessToken;
	}

	let accessToken =
		connection.accessTokenExpiresAt - EXPIRY_MARGIN_MS > Date.now()
			? await decrypt(connection.accessTokenEncrypted, "access")
			: await refresh();
	// Parallel calls that all get a 401 share one refresh.
	let retryRefresh: Promise<string> | undefined;

	return async function callTool(
		name: ReadTool,
		input: Record<string, unknown> = {},
	): Promise<Record<string, unknown>> {
		const path = `/api/v1/agent/tools/${name}`;
		let response = await postJson(path, input, accessToken);
		if (response.status === 401) {
			retryRefresh ??= refresh();
			accessToken = await retryRefresh;
			response = await postJson(path, input, accessToken);
			if (response.status === 401) {
				throw appError(
					"tsenta",
					asString(response.body.error_description) ??
						"Tsenta refused this account.",
				);
			}
		}
		const result = asRecord(response.body.result);
		if (!response.ok || response.body.ok === false || !result) {
			throw tsentaError(response.body, "Tsenta couldn’t load this. Try again.");
		}
		return result;
	};
}
