/**
 * Stateless signed session tokens (HMAC-SHA256, Web Crypto — works in proxy
 * and route handlers). The payload carries NO personal data: only a role, an
 * opaque account id and an expiry timestamp.
 */
import type { Role } from "./policy";

export const SESSION_COOKIE = "med8es_session";
export const SESSION_TTL_SECONDS = 8 * 60 * 60;

export interface SessionPayload {
  /** role */
  r: Role;
  /** opaque account id */
  i: string;
  /** expiry, epoch seconds */
  e: number;
}

const DEV_SECRET = "dev-only-insecure-session-secret-do-not-use-in-production";
const TOKEN_VERSION = "v1";
const enc = new TextEncoder();

export function getSessionSecret(env: Record<string, string | undefined> = process.env): string {
  const s = env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  if (env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET (min 16 chars) must be set in production");
  }
  return DEV_SECRET;
}

export function tryGetSessionSecret(env: Record<string, string | undefined> = process.env): string | null {
  try {
    return getSessionSecret(env);
  } catch {
    return null;
  }
}

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmacKey(secret: string, usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

export async function signSession(
  data: { role: Role; id: string },
  secret: string,
  nowMs: number = Date.now(),
  ttlSeconds: number = SESSION_TTL_SECONDS,
): Promise<string> {
  const payload: SessionPayload = {
    r: data.role,
    i: data.id,
    e: Math.floor(nowMs / 1000) + ttlSeconds,
  };
  const body = toB64Url(enc.encode(JSON.stringify(payload)));
  const signingInput = `${TOKEN_VERSION}.${body}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), enc.encode(signingInput));
  return `${signingInput}.${toB64Url(new Uint8Array(sig))}`;
}

export async function verifySession(
  token: string | undefined | null,
  secret: string,
  nowMs: number = Date.now(),
): Promise<SessionPayload | null> {
  if (!token || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) return null;
  const [version, body, sig] = parts as [string, string, string];
  const sigBytes = fromB64Url(sig);
  const bodyBytes = fromB64Url(body);
  if (!sigBytes || !bodyBytes) return null;
  // crypto.subtle.verify performs a constant-time comparison.
  const ok = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret, "verify"),
    sigBytes as BufferSource,
    enc.encode(`${version}.${body}`),
  );
  if (!ok) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(bodyBytes)) as Partial<SessionPayload>;
    if (p.r !== "admin" && p.r !== "tester") return null;
    if (typeof p.i !== "string" || p.i.length === 0 || p.i.length > 64) return null;
    if (typeof p.e !== "number" || !Number.isFinite(p.e)) return null;
    if (p.e <= Math.floor(nowMs / 1000)) return null;
    return { r: p.r, i: p.i, e: p.e };
  } catch {
    return null;
  }
}
