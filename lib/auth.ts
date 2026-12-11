// Edge + Node: sólo Web Crypto, sin Buffer ni node:crypto.
export const SESSION_COOKIE = "admin_session";
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const enc = new TextEncoder();

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  return new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function equal(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function createSessionToken(secret: string, now = Date.now()): Promise<string> {
  const exp = String(now + SESSION_TTL_MS);
  return `${exp}.${b64url(await hmac(secret, exp))}`;
}

export async function verifySessionToken(
  token: string | undefined, secret: string, now = Date.now(),
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) return false;
  const [exp, sig] = parts;
  if (Number(exp) <= now) return false;
  return equal(enc.encode(sig), enc.encode(b64url(await hmac(secret, exp))));
}

export async function passwordMatches(input: string, expected: string, secret: string): Promise<boolean> {
  return equal(await hmac(secret, input), await hmac(secret, expected));
}
