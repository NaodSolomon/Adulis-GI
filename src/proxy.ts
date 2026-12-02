// Next.js 16 proxy: per-request CSP nonce, provider session refresh and default-deny routing.
// It is a first gate only; every protected page and handler re-checks full access on the server.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { parseServerConfig } from "./server/auth/config";
import { denialRedirect, denialStatus, type DenyReason } from "./server/auth/policy";
import { routePolicy } from "./server/auth/routes";
import { buildCsp, newNonce } from "./server/security/csp";

const COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

function withSecurityHeaders(response: NextResponse, csp: string, https: boolean): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  // HSTS only applies over TLS; set it when the configured origin is HTTPS (hosted verification deferred).
  if (https) response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return response;
}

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
  const https = config.ok && config.config.appOrigin.startsWith("https://");
  const nonce = newNonce();
  // Browsers upload files straight to private storage with a one-object signed URL (D-22).
  const connect = config.ok ? [new URL(config.config.supabaseUrl).origin] : [];
  const csp = buildCsp(nonce, { development: process.env.NODE_ENV === "development", https, connect });

  // Next.js reads the CSP (and its nonce) from the request headers and applies the nonce to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const next = () => NextResponse.next({ request: { headers: requestHeaders } });

  if (!config.ok) return withSecurityHeaders(policy === "public" ? next() : deny(request, "unavailable"), csp, false);

  let response = next();
  const supabase = createServerClient(config.config.supabaseUrl, config.config.supabasePublishableKey, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        requestHeaders.set("cookie", request.cookies.toString());
        response = next();
        for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, ...COOKIE_OPTIONS });
      },
    },
  });
  // Validates (and if needed refreshes) the provider session. Errors count as "no session".
  const { data } = await supabase.auth.getClaims().catch(() => ({ data: null }));
  if (policy !== "public" && !data?.claims) return withSecurityHeaders(deny(request, "unauthenticated"), csp, https);
  return withSecurityHeaders(response, csp, https);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
