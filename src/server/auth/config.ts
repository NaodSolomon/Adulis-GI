import { z } from "zod";

const secureOrLocal = (value: string) => {
  const url = new URL(value);
  return url.protocol === "https:" || url.hostname === "127.0.0.1" || url.hostname === "localhost";
};

const schema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
  APP_ORIGIN: z.url(),
  TRUSTED_CLIENT_IP_HEADER: z.string().regex(/^[a-z0-9-]+$/).optional(),
});

export interface ServerConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
  supabaseSecretKey: string;
  databaseUrl: string;
  appOrigin: string;
  trustedClientIpHeader: string | null;
}

export type ConfigResult = { ok: true; config: ServerConfig } | { ok: false; invalid: string[] };

/** Validates server configuration. Failure reports variable NAMES only, never values. */
export function parseServerConfig(env: Record<string, string | undefined>): ConfigResult {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    return { ok: false, invalid: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].sort() };
  }
  const e = parsed.data;
  if (env.NODE_ENV === "production") {
    // Production must use TLS end to end (local hosts allowed only for smoke testing a production build).
    if (!secureOrLocal(e.APP_ORIGIN)) return { ok: false, invalid: ["APP_ORIGIN"] };
    if (!secureOrLocal(e.SUPABASE_URL)) return { ok: false, invalid: ["SUPABASE_URL"] };
    // Without the platform's client-IP header all clients share one rate-limit bucket (D-28): refuse to run.
    if (!e.TRUSTED_CLIENT_IP_HEADER) return { ok: false, invalid: ["TRUSTED_CLIENT_IP_HEADER"] };
  }
  return {
    ok: true,
    config: {
      supabaseUrl: e.SUPABASE_URL,
      supabasePublishableKey: e.SUPABASE_PUBLISHABLE_KEY,
      supabaseSecretKey: e.SUPABASE_SECRET_KEY,
      databaseUrl: e.DATABASE_URL,
      appOrigin: new URL(e.APP_ORIGIN).origin,
      trustedClientIpHeader: e.TRUSTED_CLIENT_IP_HEADER ?? null,
    },
  };
}
