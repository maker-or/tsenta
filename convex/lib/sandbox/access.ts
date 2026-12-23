// Who a sandbox call is for. The sandbox never sees a real Tsenta token: it gets
// its own, encrypted with a key only this deployment has, so nobody can make one.
import type { Id } from "../../_generated/dataModel";
import { env } from "../../_generated/server";
import { decryptSecret, encryptSecret } from "../crypto";

export const SANDBOX_PATH = "/tsenta-sandbox";
export const TOOLS_PATH = "/api/v1/agent/tools/";

const CONTEXT = "sandbox-access-token";
const TOKEN_MS = 60 * 60 * 1000;

export async function sandboxToken(userId: Id<"users">): Promise<string> {
	return await encryptSecret(
		env.TOKEN_ENCRYPTION_KEY,
		JSON.stringify({ userId, expiresAt: Date.now() + TOKEN_MS }),
		CONTEXT,
	);
}

export async function readSandboxToken(
	token: string | undefined,
): Promise<Id<"users"> | null> {
	try {
		const { userId, expiresAt } = JSON.parse(
			await decryptSecret(env.TOKEN_ENCRYPTION_KEY, token ?? "", CONTEXT),
		);
		return expiresAt > Date.now() ? userId : null;
	} catch {
		return null;
	}
}
