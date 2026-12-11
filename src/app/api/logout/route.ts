import { NextResponse, type NextRequest } from "next/server";
import { shouldUseSecureCookie } from "@/lib/auth/policy";
import { SESSION_COOKIE } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store", "Clear-Site-Data": '"cache"' } },
  );
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
    secure: shouldUseSecureCookie({
      nodeEnv: process.env.NODE_ENV,
      protocol: req.nextUrl.protocol,
      hostname: req.nextUrl.hostname,
    }),
  });
  return res;
}
