const VERSION = "v1";
const IV_BYTES = 12;

function toBase64(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function importKey(keyBase64: string): Promise<CryptoKey> {
	const raw = fromBase64(keyBase64.trim());
	if (raw.length !== 32) {
		throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes, base64 encoded.");
	}
	return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
		"encrypt",
		"decrypt",
	]);
}

/**
 * AES-256-GCM. `context` (user id + field name) is authenticated with the
 * ciphertext, so a value copied to another user or field fails to decrypt.
 */
export async function encryptSecret(
	keyBase64: string,
	plaintext: string,
	context: string,
): Promise<string> {
	const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
	const ciphertext = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(context) },
		await importKey(keyBase64),
		new TextEncoder().encode(plaintext),
	);
	return [VERSION, toBase64(iv), toBase64(new Uint8Array(ciphertext))].join(
		".",
	);
}

export async function decryptSecret(
	keyBase64: string,
	encrypted: string,
	context: string,
): Promise<string> {
	const [version, iv, ciphertext] = encrypted.split(".");
	if (version !== VERSION || !iv || !ciphertext) {
		throw new Error("Unrecognised encrypted value.");
	}
	const plaintext = await crypto.subtle.decrypt(
		{
			name: "AES-GCM",
			iv: fromBase64(iv),
			additionalData: new TextEncoder().encode(context),
		},
		await importKey(keyBase64),
		fromBase64(ciphertext),
	);
	return new TextDecoder().decode(plaintext);
}

export function randomToken(): string {
	return toBase64(crypto.getRandomValues(new Uint8Array(32)));
}

export async function sha256(value: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(value),
	);
	return toBase64(new Uint8Array(digest));
}
