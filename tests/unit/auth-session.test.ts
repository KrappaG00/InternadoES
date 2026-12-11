import { describe, expect, it } from "vitest";
import { getSessionSecret, tryGetSessionSecret, signSession, verifySession, SESSION_TTL_SECONDS } from "@/lib/auth/session";
import { LoginRateLimiter } from "@/lib/auth/rateLimit";

const SECRET = "unit-test-secret-0123456789";
const NOW = 1_800_000_000_000;

function tamper(token: string, idx: number, replacement: string): string {
  const parts = token.split(".");
  parts[idx] = replacement;
  return parts.join(".");
}

describe("session tokens", () => {
  it("round-trips role and opaque id with no personal data", async () => {
    const token = await signSession({ role: "tester", id: "tester" }, SECRET, NOW);
    const payload = await verifySession(token, SECRET, NOW + 1000);
    expect(payload).toEqual({ r: "tester", i: "tester", e: NOW / 1000 + SESSION_TTL_SECONDS });
    const body = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString());
    expect(Object.keys(body).sort()).toEqual(["e", "i", "r"]);
  });

  it("rejects expired tokens", async () => {
    const token = await signSession({ role: "admin", id: "admin" }, SECRET, NOW);
    expect(await verifySession(token, SECRET, NOW + (SESSION_TTL_SECONDS + 1) * 1000)).toBeNull();
  });

  it("rejects wrong secret, tampered payload and tampered signature", async () => {
    const token = await signSession({ role: "tester", id: "tester" }, SECRET, NOW);
    expect(await verifySession(token, "another-secret-0123456789", NOW)).toBeNull();
    const forged = Buffer.from(JSON.stringify({ r: "admin", i: "admin", e: NOW / 1000 + 99999 })).toString("base64url");
    expect(await verifySession(tamper(token, 1, forged), SECRET, NOW)).toBeNull();
    expect(await verifySession(tamper(token, 2, "AAAA"), SECRET, NOW)).toBeNull();
  });

  it("rejects malformed input", async () => {
    for (const t of [undefined, null, "", "abc", "v1.a.b", "v2.a.b.c", "a.b.c.d", "x".repeat(2000)]) {
      expect(await verifySession(t, SECRET, NOW)).toBeNull();
    }
  });

  it("requires SESSION_SECRET in production but has a dev default otherwise", () => {
    expect(() => getSessionSecret({ NODE_ENV: "production" })).toThrow();
    expect(() => getSessionSecret({ NODE_ENV: "production", SESSION_SECRET: "short" })).toThrow();
    expect(tryGetSessionSecret({ NODE_ENV: "production" })).toBeNull();
    expect(tryGetSessionSecret({ NODE_ENV: "production", SESSION_SECRET: "short" })).toBeNull();
    expect(getSessionSecret({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(32) })).toBe("x".repeat(32));
    expect(getSessionSecret({ NODE_ENV: "development" }).length).toBeGreaterThan(16);
  });
});

describe("login rate limiter", () => {
  it("blocks after max failures and recovers after the window", () => {
    const rl = new LoginRateLimiter({ maxFailures: 3, windowMs: 1000 });
    for (let i = 0; i < 3; i++) rl.recordFailure("ip", 0);
    expect(rl.retryAfter("ip", 500)).toBeGreaterThan(0);
    expect(rl.retryAfter("other", 500)).toBe(0);
    expect(rl.retryAfter("ip", 1500)).toBe(0);
  });

  it("clears the counter on success", () => {
    const rl = new LoginRateLimiter({ maxFailures: 2, windowMs: 1000 });
    rl.recordFailure("ip", 0);
    rl.recordFailure("ip", 0);
    rl.recordSuccess("ip");
    expect(rl.retryAfter("ip", 10)).toBe(0);
  });
});
