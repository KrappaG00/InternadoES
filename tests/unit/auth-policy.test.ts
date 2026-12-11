import { describe, expect, it } from "vitest";
import {
  decideAccess,
  isLinkVisibleForRole,
  normalizePath,
  shouldUseSecureCookie,
} from "@/lib/auth/policy";

describe("auth policy", () => {
  it("sends unauthenticated requests to /login, including data and api", () => {
    for (const p of ["/", "/internado", "/data/mcqs/x.json", "/data/portal/manifest.json", "/api/private", "/admin"]) {
      expect(decideAccess(p, null)).toEqual({ action: "login" });
    }
  });

  it("keeps login, logout and static assets public", () => {
    for (const p of ["/login", "/api/login", "/api/logout", "/_next/static/a.js", "/icons/icon-192.svg", "/manifest.webmanifest", "/sw.js", "/favicon.ico"]) {
      expect(decideAccess(p, null)).toEqual({ action: "allow" });
    }
  });

  it("allows admin everywhere", () => {
    for (const p of ["/", "/malla", "/admin", "/data/portal/manifest.json", "/asignatura/3"]) {
      expect(decideAccess(p, "admin")).toEqual({ action: "allow" });
    }
  });

  it("allows tester only on internado pages and their data", () => {
    const ok = ["/internado", "/internado/", "/simulador", "/casos", "/glosario", "/teoria/cir-abdomen", "/data/mcqs/cir-abdomen.json", "/data/cases/a.json", "/data/theory/a.json", "/data/glossary.json", "/data/glossary/cirugia.json", "/data/manifest.json", "/login-not"].slice(0, -1);
    for (const p of ok) expect(decideAccess(p, "tester")).toEqual({ action: "allow" });
  });

  it("redirects tester pages outside the allow-list to /internado", () => {
    for (const p of ["/", "/malla", "/asignatura/1", "/flashcards", "/simuladores", "/planificador", "/progreso", "/admin", "/casos-x", "/internado/extra"]) {
      expect(decideAccess(p, "tester")).toEqual({ action: "redirect", to: "/internado" });
    }
  });

  it("forbids tester access to portal data and unknown api", () => {
    for (const p of ["/data/portal/manifest.json", "/data/portal/subjects/1/theory.json", "/data/other.json", "/api/private"]) {
      expect(decideAccess(p, "tester")).toEqual({ action: "forbid" });
    }
  });

  it("is not fooled by traversal or encoding tricks", () => {
    expect(normalizePath("/data/mcqs/../portal/x")).toBeNull();
    expect(normalizePath("/data/mcqs/%2e%2e/portal/x")).toBeNull();
    expect(normalizePath("/a%zz")).toBeNull();
    expect(decideAccess("/data/mcqs/../portal/manifest.json", "tester")).toEqual({ action: "forbid" });
    expect(decideAccess("/data/mcqs/%2e%2e/portal/manifest.json", "tester")).toEqual({ action: "forbid" });
    expect(decideAccess("/data/mcqs/..%2fportal", "tester")).toEqual({ action: "forbid" });
    expect(decideAccess("//internado", null)).toEqual({ action: "login" });
  });

  it("redirects logged-in users away from /login", () => {
    expect(decideAccess("/login", "tester")).toEqual({ action: "redirect", to: "/internado" });
    expect(decideAccess("/login", "admin")).toEqual({ action: "redirect", to: "/" });
  });

  it("filters nav links per role", () => {
    expect(isLinkVisibleForRole("/malla", "admin")).toBe(true);
    expect(isLinkVisibleForRole("/malla", "tester")).toBe(false);
    expect(isLinkVisibleForRole("/internado", "tester")).toBe(true);
    expect(isLinkVisibleForRole("/internado", null)).toBe(false);
  });

  it("uses Secure cookies in production except on http localhost", () => {
    expect(shouldUseSecureCookie({ nodeEnv: "production", protocol: "https:", hostname: "app.vercel.app" })).toBe(true);
    expect(shouldUseSecureCookie({ nodeEnv: "production", protocol: "http:", hostname: "localhost" })).toBe(false);
    expect(shouldUseSecureCookie({ nodeEnv: "production", protocol: "http:", hostname: "example.com" })).toBe(true);
    expect(shouldUseSecureCookie({ nodeEnv: "production", protocol: "https:", hostname: "localhost" })).toBe(true);
    expect(shouldUseSecureCookie({ nodeEnv: "development", protocol: "http:", hostname: "example.com" })).toBe(false);
  });
});
