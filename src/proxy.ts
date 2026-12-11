import { NextResponse, type NextRequest } from "next/server";
import { decideAccess, LOGIN_PATH } from "@/lib/auth/policy";
import { SESSION_COOKIE, tryGetSessionSecret, verifySession } from "@/lib/auth/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const secret = tryGetSessionSecret();
  const session = secret
    ? await verifySession(request.cookies.get(SESSION_COOKIE)?.value, secret)
    : null;
  const decision = decideAccess(pathname, session?.r ?? null);

  let response: NextResponse;
  switch (decision.action) {
    case "allow":
      response = NextResponse.next();
      break;
    case "redirect":
      response = NextResponse.redirect(new URL(decision.to, request.url));
      break;
    case "forbid":
      response = new NextResponse("Prohibido", { status: 403 });
      break;
    default: {
      response = NextResponse.redirect(new URL(LOGIN_PATH, request.url));
      // Drop an invalid/expired cookie, if any.
      if (request.cookies.has(SESSION_COOKIE)) response.cookies.delete(SESSION_COOKIE);
    }
  }
  // Authenticated content must never be stored by shared/browser caches.
  if (decision.action !== "allow" || session) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  // Everything except Next internals' static files; /_next is also public in policy.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
