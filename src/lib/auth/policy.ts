/**
 * Pure role/path access policy (no I/O, safe for proxy, server and tests).
 * Default is DENY: anything not explicitly allowed for a role is refused.
 */

export type Role = "admin" | "tester";

export type Decision =
  | { action: "allow" }
  | { action: "login" } // no/invalid session -> /login
  | { action: "redirect"; to: string } // authenticated but not allowed (page)
  | { action: "forbid" }; // authenticated but not allowed (data / api)

export const LOGIN_PATH = "/login";
export const TESTER_HOME = "/internado";
export const ADMIN_HOME = "/";

/** Reachable without a session. */
const PUBLIC_EXACT = new Set<string>([
  "/login",
  "/api/login",
  "/api/logout",
  "/favicon.ico",
  "/manifest.webmanifest",
  "/sw.js",
]);
const PUBLIC_PREFIXES = ["/_next/", "/icons/"];

const TESTER_PAGE_PATTERNS: RegExp[] = [
  /^\/internado$/,
  /^\/simulador$/,
  /^\/casos$/,
  /^\/glosario$/,
  /^\/teoria(\/[^/]+)*$/,
];

const TESTER_DATA_PATTERNS: RegExp[] = [
  /^\/data\/mcqs(\/.*)?$/,
  /^\/data\/cases(\/.*)?$/,
  /^\/data\/theory(\/.*)?$/,
  /^\/data\/glossary(\.json|\/.*)?$/,
  /^\/data\/manifest\.json$/,
];

/**
 * Canonicalise a pathname. Returns null for anything suspicious
 * (bad encoding, traversal, backslashes, NUL, empty segments).
 */
export function normalizePath(raw: string): string | null {
  let p: string;
  try {
    p = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!p.startsWith("/") || p.includes("\\") || p.includes("\0")) return null;
  if (p.includes("//")) return null;
  const segments = p.split("/");
  if (segments.some((s) => s === ".." || s === ".")) return null;
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p;
}

export function isPublicPath(pathname: string): boolean {
  const p = normalizePath(pathname);
  if (p === null) return false;
  if (PUBLIC_EXACT.has(p)) return true;
  return PUBLIC_PREFIXES.some((prefix) => p.startsWith(prefix));
}

export function isDataPath(pathname: string): boolean {
  return pathname === "/data" || pathname.startsWith("/data/");
}

export function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

export function isTesterAllowed(pathname: string): boolean {
  const p = normalizePath(pathname);
  if (p === null) return false;
  return (
    TESTER_PAGE_PATTERNS.some((re) => re.test(p)) ||
    TESTER_DATA_PATTERNS.some((re) => re.test(p))
  );
}

export function roleHome(role: Role): string {
  return role === "admin" ? ADMIN_HOME : TESTER_HOME;
}

/** Decide what to do with a request for `pathname` given the (verified) role. */
export function decideAccess(pathname: string, role: Role | null): Decision {
  const p = normalizePath(pathname);
  if (p === null) return role ? { action: "forbid" } : { action: "login" };

  if (isPublicPath(p)) {
    // An authenticated user visiting /login goes to their home.
    if (p === LOGIN_PATH && role) return { action: "redirect", to: roleHome(role) };
    return { action: "allow" };
  }
  if (!role) return { action: "login" };
  if (role === "admin") return { action: "allow" };

  if (isTesterAllowed(p)) return { action: "allow" };
  if (isDataPath(p) || isApiPath(p)) return { action: "forbid" };
  return { action: "redirect", to: TESTER_HOME };
}

/** Nav links visible for a role. */
export function isLinkVisibleForRole(href: string, role: Role | null): boolean {
  if (role === "admin") return true;
  if (role === "tester") return isTesterAllowed(href);
  return false;
}

/**
 * Secure cookies in production, except plain-http localhost (dev / e2e tests).
 */
export function shouldUseSecureCookie(opts: {
  nodeEnv: string | undefined;
  protocol: string;
  hostname: string;
}): boolean {
  if (opts.nodeEnv !== "production") return false;
  const local =
    opts.hostname === "localhost" ||
    opts.hostname === "127.0.0.1" ||
    opts.hostname === "[::1]" ||
    opts.hostname === "::1";
  const http = opts.protocol === "http" || opts.protocol === "http:";
  return !(local && http);
}
