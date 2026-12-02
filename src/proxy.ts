// Next.js 16 proxy: refreshes the provider session cookies and applies default-deny routing.
// It is a first gate only; every protected page and handler re-checks full access on the server.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { parseServerConfig } from "./server/auth/config";
import { denialRedirect, denialStatus, type DenyReason } from "./server/auth/policy";
import { routePolicy } from "./server/auth/routes";

const COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

function deny(request: NextRequest, reason: DenyReason): NextResponse {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/")) {
    const status = denialStatus(reason);
    return NextResponse.json(
      { code: status === 503 ? "unavailable" : "unauthenticated", message: "Access denied." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.redirect(new URL(denialRedirect(reason, path), request.url));
}

export async function proxy(request: NextRequest) {
  const policy = routePolicy(request.nextUrl.pathname);
  const config = parseServerConfig(process.env);
  if (!config.ok) return policy === "public" ? NextResponse.next() : deny(request, "unavailable");

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.config.supabaseUrl, config.config.supabasePublishableKey, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, ...COOKIE_OPTIONS });
      },
    },
  });
  // Validates (and if needed refreshes) the provider session. Errors count as "no session".
  const { data } = await supabase.auth.getClaims().catch(() => ({ data: null }));
  if (policy !== "public" && !data?.claims) return deny(request, "unauthenticated");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
