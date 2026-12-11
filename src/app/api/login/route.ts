import { NextResponse, type NextRequest } from "next/server";
import { authenticate } from "@/lib/auth/users.server";
import { LoginRateLimiter } from "@/lib/auth/rateLimit";
import { shouldUseSecureCookie, roleHome } from "@/lib/auth/policy";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, tryGetSessionSecret, signSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const limiter = new LoginRateLimiter({ maxFailures: 8, windowMs: 10 * 60 * 1000 });
const FAILURE_DELAY_MS = 400;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const NO_STORE = { "Cache-Control": "no-store" };

function clientKey(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

export async function POST(req: NextRequest) {
  const key = clientKey(req);
  const wait = limiter.retryAfter(key);
  if (wait > 0) {
    return NextResponse.json(
      { error: "Demasiados intentos. Inténtalo de nuevo más tarde." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(wait) } },
    );
  }

  const secret = tryGetSessionSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "Falta configurar SESSION_SECRET (mínimo 16 caracteres) en las variables de entorno de Vercel." },
      { status: 503, headers: NO_STORE },
    );
  }

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const rec = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const result = await authenticate(rec.username, rec.password);

  if (!result) {
    limiter.recordFailure(key);
    await sleep(FAILURE_DELAY_MS);
    return NextResponse.json(
      { error: "Usuario o contraseña incorrectos." },
      { status: 401, headers: NO_STORE },
    );
  }

  limiter.recordSuccess(key);
  const token = await signSession({ role: result.role, id: result.id }, secret);
  const res = NextResponse.json({ ok: true, redirect: roleHome(result.role) }, { headers: NO_STORE });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: shouldUseSecureCookie({
      nodeEnv: process.env.NODE_ENV,
      protocol: req.nextUrl.protocol,
      hostname: req.nextUrl.hostname,
    }),
  });
  return res;
}
