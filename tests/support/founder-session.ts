// Creates a SYNTHETIC founder through the real flow (operator invitation -> redemption -> email confirmation via
// Mailpit -> password sign-in -> TOTP enrollment) against LOCAL Supabase, and returns the @supabase/ssr cookies
// exactly as the app would set them. Test-only; never used by application code.
import { createServerClient } from "@supabase/ssr";
import type { Sql } from "postgres";
import { createInvitation, redeemInvitation } from "@/server/auth/membership";
import { supabaseProviderAdmin } from "@/server/auth/supabase-provider";
import { awaitEmailLink, type LocalSupabase } from "./local-supabase";
import { totp } from "./totp";

// Synthetic password for disposable LOCAL test founders only (never a real credential).
export const SYNTHETIC_PASSWORD = "Synthetic-Passw0rd"; // gitleaks:allow

export interface FounderSession {
  email: string;
  accountId: string;
  cookies: { name: string; value: string }[];
}

export async function createFounderSession(env: LocalSupabase, sql: Sql, opts: { email: string; appOrigin: string; mfa?: boolean }): Promise<FounderSession> {
  const admin = supabaseProviderAdmin({ url: env.url, secretKey: env.secretKey, publishableKey: env.publishableKey, appOrigin: opts.appOrigin });
  const inv = await createInvitation(sql, { email: opts.email, issuer: { kind: "operator" } });
  const res = await redeemInvitation(sql, admin, { token: inv.token, password: SYNTHETIC_PASSWORD });
  if (!res.ok) throw new Error(`redemption failed: ${res.reason}`);

  const jar = new Map<string, string>();
  const client = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const tokenHash = await awaitEmailLink(env, opts.email, "email");
  const verified = await client.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  if (verified.error) throw new Error("email confirmation failed");
  await client.auth.signOut({ scope: "local" });
  const signIn = await client.auth.signInWithPassword({ email: opts.email, password: SYNTHETIC_PASSWORD });
  if (signIn.error) throw new Error("sign-in failed");
  if (opts.mfa !== false) {
    const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "e2e" });
    if (error || !data) throw new Error("mfa enroll failed");
    const v = await client.auth.mfa.challengeAndVerify({ factorId: data.id, code: totp(data.totp.secret) });
    if (v.error) throw new Error("mfa verify failed");
  }
  return { email: opts.email, accountId: res.accountId, cookies: [...jar].map(([name, value]) => ({ name, value })) };
}
