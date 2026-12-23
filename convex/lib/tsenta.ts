// The only file that talks to Tsenta. API reference: https://tsenta.com/agents.md
// For a person whose mode is "sandbox", tools run on our stand-in (convex/sandbox.ts).
// Sign-in always reaches Tsenta: it proves who the person is and costs nothing.
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { type ActionCtx, env } from "../_generated/server";
import { decryptSecret, encryptSecret } from "./crypto";
import type { Mode } from "../store";
import { appError } from "./errors";
import { asBoolean, asRecord, asString } from "./parse";
import { SANDBOX_PATH, sandboxToken, TOOLS_PATH } from "./sandbox/access";

const API = "https://api.tsenta.com";
const TIMEOUT_MS = 25_000;
// Finding people and checking an email can take most of a minute.
const LOOKUP_TIMEOUT_MS = 60_000;
const EXPIRY_MARGIN_MS = 60_000;

/**
 * Tools the app may run at any time. All of them only read. Anything that acts for
 * the user (apply, approve, send) must not be added here: it goes through
 * runApproved, which needs their recorded yes.
 */
type ReadTool =
	| "get-application-balance"
	| "get-application-review"
	| "get-application-status"
	| "get-inbox-message"
	| "get-apply-preferences"
	| "get-profile-status"
	| "get-job-details"
	| "get-job-recommendations"
	| "get-matching-profile-summary"
	| "get-resume-profile"
	| "list-applications"
	| "list-inbox-messages"
	| "list-resume-profiles"
	| "list-tracked-applications";

/** Saves what the person typed into a form to their Tsenta profile. */
export type ProfileTool =
	| "set-application-preferences"
	| "set-personal-info"
	| "set-work-authorization";

/**
 * Helps the person write to someone. Nothing here reaches anybody: Tsenta only
 * keeps the draft, and the person sends it. The two lookups use up a daily
 * allowance, so they run only for a company the person asked about.
 */
export type NetworkTool =
	| "find-networking-contacts"
	| "find-contact-email"
	| "save-outreach-draft";

type AnyTool =
	| ReadTool
	| ProfileTool
	| NetworkTool
	| "set-apply-preferences"
	| ActingTool;
type ActingTool =
	| "apply-to-job"
	| "approve-application"
	| "regenerate-resume"
	| "skip-optimization"
	| "stop-applications"
	| "submit-application-review";

const secretContext = (userId: Id<"users">, field: string) =>
	`${userId}:${field}`;

async function request(
	url: string,
	init: RequestInit,
	timeoutMs = TIMEOUT_MS,
) {
	let response: Response;
	try {
		response = await fetch(url, {
			...init,
			signal: AbortSignal.timeout(timeoutMs),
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

const postJson = (
	url: string,
	body: unknown,
	accessToken?: string,
	timeoutMs?: number,
) =>
	request(
		url,
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				...(accessToken && { Authorization: `Bearer ${accessToken}` }),
			},
			body: JSON.stringify(body),
		},
		timeoutMs,
	);

function tsentaError(body: Record<string, unknown>, fallback: string) {
	return appError("tsenta", asString(body.message) ?? fallback);
}

export async function startSignup(email: string) {
	const { ok, body } = await postJson(`${API}/api/v1/agent-signup/start`, {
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
	const { ok, body } = await postJson(`${API}/api/v1/agent-signup/verify`, {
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

/** Where tools run for one user, and how to get and renew the access token. */
async function connect(ctx: ActionCtx, userId: Id<"users">, mode: Mode) {
	if (mode === "sandbox") {
		return {
			toolsUrl: `${env.CONVEX_SITE_URL}${SANDBOX_PATH}${TOOLS_PATH}`,
			accessToken: await sandboxToken(userId),
			refresh: () => sandboxToken(userId),
		};
	}
	const { accessToken, refresh } = await liveConnection(ctx, userId);
	return { toolsUrl: `${API}${TOOLS_PATH}`, accessToken, refresh };
}

async function liveConnection(ctx: ActionCtx, userId: Id<"users">) {
	const reconnect = () =>
		appError("reconnect", "Your Tsenta connection ended. Sign in again.");
	const connection = await ctx.runQuery(internal.store.getConnection, {
		userId,
	});
	if (!connection) {
		await ctx.runMutation(internal.store.signOutUnconnected, { userId });
		throw reconnect();
	}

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
		const { ok, body } = await request(`${API}/oauth/token`, {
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
		const {
			accessTokenEncrypted,
			refreshTokenEncrypted,
			accessTokenExpiresAt,
		} = await encryptCredentials(userId, {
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

	const accessToken =
		connection.accessTokenExpiresAt - EXPIRY_MARGIN_MS > Date.now()
			? await decrypt(connection.accessTokenEncrypted, "access")
			: await refresh();
	return { accessToken, refresh };
}

type Result = Promise<Record<string, unknown>>;

/** Runs the read-only tools as one user, where they are now unless `mode` says. */
export async function tsentaFor(
	ctx: ActionCtx,
	userId: Id<"users">,
	mode?: Mode,
): Promise<(name: ReadTool, input?: Record<string, unknown>) => Result> {
	return await toolsFor(ctx, userId, mode);
}

/** Finds people and keeps drafts for the person to send themselves. */
export async function networkFor(
	ctx: ActionCtx,
	userId: Id<"users">,
): Promise<(name: NetworkTool, input: Record<string, unknown>) => Result> {
	return await toolsFor(ctx, userId);
}

/** Saves the person's own answers. Call it only with what they just typed. */
export async function saveToProfile(
	ctx: ActionCtx,
	userId: Id<"users">,
	tool: ProfileTool,
	input: Record<string, unknown>,
) {
	const callTool = await toolsFor(ctx, userId);
	await callTool(tool, input);
}

/**
 * The only way anything acts for someone: spends one recorded approval, and does
 * just what that approval says.
 */
export async function runApproved(
	ctx: ActionCtx,
	approvalId: Id<"approvals">,
	{
		check,
		onAct,
	}: {
		/**
		 * The last thing before Tsenta is asked to act: throws if what they approved
		 * is no longer what is there. Returns what they changed on the form, or what
		 * they want changed in the resume.
		 */
		check?: () => Promise<{
			edits?: Record<string, unknown>;
			instructions?: string;
		}>;
		/** Called right before the one request that acts. */
		onAct: () => void;
	},
) {
	const { userId, mode, kind, target } = await ctx.runMutation(
		internal.approvals.use,
		{ id: approvalId },
	);
	// Where they said yes, even if they switch while this runs.
	const callTool = await toolsFor(ctx, userId, mode);
	const act = (tool: ActingTool, input: Record<string, unknown>) => {
		onAct();
		return callTool(tool, input);
	};
	switch (kind) {
		case "apply": {
			// Each application must stop for the person twice: at the resume, and at
			// the filled form where the employer's system allows it.
			const saved = await callTool("get-apply-preferences");
			if (
				saved.reviewBeforeSubmit !== true ||
				saved.autoApproveResume !== false
			) {
				// They stay on, even if this job is then refused: turning them off could
				// send another application that is still under way without asking.
				await ctx.runMutation(internal.approvals.keepPreferences, {
					id: approvalId,
					preferencesBefore: {
						reviewBeforeSubmit: asBoolean(saved.reviewBeforeSubmit),
						autoApproveResume: asBoolean(saved.autoApproveResume),
					},
				});
				await callTool("set-apply-preferences", {
					reviewBeforeSubmit: true,
					autoApproveResume: false,
				});
			}
			return await act("apply-to-job", {
				jobId: target,
				optimizationModeOverride: "HONEST",
			});
		}
		case "resume":
			await check?.();
			return await act("approve-application", { applicationId: target });
		case "submit": {
			const edits = (await check?.())?.edits ?? {};
			return await act("submit-application-review", {
				applicationId: target,
				decision: "approve",
				...(Object.keys(edits).length > 0 && { edits }),
			});
		}
		case "redo": {
			const instructions = (await check?.())?.instructions;
			// For this job only: `applyToFuture` would change their settings.
			return await act("regenerate-resume", {
				applicationId: target,
				...(instructions && { instructions }),
			});
		}
		case "original":
			await check?.();
			return await act("skip-optimization", { applicationId: target });
		case "stop":
			return await act("stop-applications", { applicationIds: [target] });
	}
}

/** Runs tools as one user, refreshing the hourly access token when needed. */
async function toolsFor(ctx: ActionCtx, userId: Id<"users">, mode?: Mode) {
	const { toolsUrl, refresh, ...connection } = await connect(
		ctx,
		userId,
		mode ?? (await ctx.runQuery(internal.store.mode, { userId })),
	);
	let { accessToken } = connection;
	// Parallel calls that all get a 401 share one refresh.
	let retryRefresh: Promise<string> | undefined;

	return async function callTool(
		name: AnyTool,
		input: Record<string, unknown> = {},
	): Result {
		const url = `${toolsUrl}${name}`;
		const timeout = name.startsWith("find-") ? LOOKUP_TIMEOUT_MS : undefined;
		let response = await postJson(url, input, accessToken, timeout);
		if (response.status === 401) {
			retryRefresh ??= refresh();
			accessToken = await retryRefresh;
			response = await postJson(url, input, accessToken, timeout);
			if (response.status === 401) {
				throw appError(
					"tsenta",
					asString(response.body.error_description) ??
						"Tsenta refused this account.",
				);
			}
		}
		// list-resume-profiles answers with a bare list.
		const result = Array.isArray(response.body.result)
			? { items: response.body.result }
			: asRecord(response.body.result);
		// Not a no: it may have done what it was asked before the answer broke.
		if (
			response.status >= 500 ||
			response.status === 408 ||
			(response.ok && response.body.ok !== false && !result)
		) {
			throw appError(
				"unavailable",
				"Tsenta didn’t answer properly. Check back in a moment.",
			);
		}
		if (!response.ok || response.body.ok === false || !result) {
			throw tsentaError(response.body, "Tsenta couldn’t load this. Try again.");
		}
		return result;
	};
}
