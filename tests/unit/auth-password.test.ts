import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { authenticate } from "@/lib/auth/users.server";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("password hashing", () => {
  it("verifies the right password and rejects wrong ones", async () => {
    const h = await hashPassword("correct horse battery");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("correct horse batterz", h)).toBe(false);
    expect(await verifyPassword("", h)).toBe(false);
  });

  it("salts hashes so equal passwords produce different hashes", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });

  it("rejects malformed stored hashes without throwing", async () => {
    for (const bad of ["", "plain", "scrypt$1$2$3", "bcrypt$16384$8$1$a$b", "scrypt$x$8$1$a$b", "scrypt$16384$8$1$$"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });
});

describe("authenticate", () => {
  it("rejects unknown users, bad types and empty values", async () => {
    expect(await authenticate("nobody", "whatever")).toBeNull();
    expect(await authenticate("admin", "wrong-password")).toBeNull();
    expect(await authenticate("admin", "")).toBeNull();
    expect(await authenticate(undefined, "x")).toBeNull();
    expect(await authenticate("admin", 123)).toBeNull();
    expect(await authenticate("__proto__", "x")).toBeNull();
    expect(await authenticate("constructor", "x")).toBeNull();
  });

  it("accepts credentials supplied via the gitignored test env (when present)", async () => {
    const u = process.env.E2E_ADMIN_USER;
    const p = process.env.E2E_ADMIN_PASSWORD;
    if (!u || !p) return; // credentials intentionally not in the repo
    expect(await authenticate(u, p)).toEqual({ role: "admin", id: "admin" });
  });

  it("stores only scrypt hashes in the users module", () => {
    const src = readFileSync(path.join(__dirname, "../../src/lib/auth/users.server.ts"), "utf8");
    const hashes = src.match(/hash: "([^"]+)"/g) ?? [];
    expect(hashes.length).toBeGreaterThanOrEqual(6);
    for (const h of hashes) expect(h).toMatch(/hash: "scrypt\$\d+\$\d+\$\d+\$[\w-]+\$[\w-]+"/);
  });
});
