// Next.js runtime wiring for authentication. Server-only: holds the secret key and the database connection.
import "server-only";
import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import postgres, { type Sql } from "postgres";
import { cache } from "react";
import { evaluateAccess, type AccessContext } from "./access";
import { parseServerConfig, type ServerConfig } from "./config";
import type { ProviderAdmin, SessionProvider } from "./ports";
import { denialRedirect, denialStatus, type Requirement } from "./policy";
import { supabaseProviderAdmin, supabaseSessionProvider } from "./supabase-provider";
import { supabaseObjectStore, type ObjectStore } from "../storage/object-store";

export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true, // no browser Supabase client exists, so scripts never need the session cookies
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export function getConfig(): ServerConfig | null {
  const result = parseServerConfig(process.env);
  return result.ok ? result.config : null;
}

const globalForDb = globalThis as unknown as { agiSql?: Sql };

/** Runtime database connection (least-privilege role). prepare:false keeps it compatible with transaction pooling. */
export function getSql(): Sql | null {
  const config = getConfig();
  if (!config) return null;
  globalForDb.agiSql ??= postgres(config.databaseUrl, { max: 3, prepare: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
  return globalForDb.agiSql;
}

export async function getSupabase() {
  const config = getConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.supabaseUrl, config.supabasePublishableKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, ...AUTH_COOKIE_OPTIONS });
        } catch {
          // Server Components cannot set cookies; the proxy refreshes them on the next request.
        }
      },
    },
  });
}

export async function getSessionProvider(): Promise<SessionProvider | null> {
  const client = await getSupabase();
  return client ? supabaseSessionProvider(client) : null;
}

export function getProviderAdmin(): ProviderAdmin | null {
  const c = getConfig();
  return c ? supabaseProviderAdmin({ url: c.supabaseUrl, secretKey: c.supabaseSecretKey, publishableKey: c.supabasePublishableKey, appOrigin: c.appOrigin }) : null;
}

export function getObjectStore(): ObjectStore | null {
  const c = getConfig();
  return c ? supabaseObjectStore({ url: c.supabaseUrl, secretKey: c.supabaseSecretKey }) : null;
}

export async function requestMeta(): Promise<{ requestId: string; clientKey: string }> {
  const h = await headers();
  const header = getConfig()?.trustedClientIpHeader;
  const ip = header ? h.get(header)?.split(",")[0]?.trim() : undefined;
  return { requestId: randomUUID(), clientKey: ip || "unknown" };
}

/** Same-origin check for Server Actions (defence in depth on top of Next.js's own origin check and SameSite cookies). */
export async function isSameOrigin(): Promise<boolean> {
  const config = getConfig();
  if (!config) return false;
  const origin = (await headers()).get("origin");
  return origin === config.appOrigin;
}

/** One evaluation per request and requirement. */
const evaluateCached = cache(async (requirement: Requirement): Promise<AccessContext> => {
  const [sql, provider, meta] = [getSql(), await getSessionProvider(), await requestMeta()];
  return evaluateAccess(sql, provider, requirement, { requestId: meta.requestId });
});

/** Page/Server Action guard: returns the founder context or redirects. */
export async function requireFounderPage(requirement: Requirement = "full", currentPath = "/dashboard") {
  const ctx = await evaluateCached(requirement);
  if (ctx.decision.kind !== "allow" || !ctx.identity || !ctx.accountId) {
    redirect(denialRedirect(ctx.decision.kind === "deny" ? ctx.decision.reason : "unauthenticated", currentPath));
  }
  return { identity: ctx.identity, accountId: ctx.accountId, startedAt: ctx.decision.startedAt };
}

/** Route Handler guard: returns the founder context or a JSON error response. */
export async function requireFounderApi(): Promise<
  { ok: true; accountId: string; email: string | null; startedAt: Date } | { ok: false; response: NextResponse }
> {
  const ctx = await evaluateCached("full");
  if (ctx.decision.kind === "allow" && ctx.identity && ctx.accountId) {
    return { ok: true, accountId: ctx.accountId, email: ctx.identity.email, startedAt: ctx.decision.startedAt };
  }
  const reason = ctx.decision.kind === "deny" ? ctx.decision.reason : "unauthenticated";
  const status = denialStatus(reason);
  const response = NextResponse.json(
    { code: status === 401 ? "unauthenticated" : status === 503 ? "unavailable" : "forbidden", message: "Access denied.", request_id: randomUUID() },
    { status, headers: { "Cache-Control": "no-store" } },
  );
  return { ok: false, response };
}
