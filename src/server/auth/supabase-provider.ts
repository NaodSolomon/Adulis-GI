// Supabase implementation of the provider ports. Credential handling, password hashing, email verification
// and TOTP are entirely Supabase's; AGI never stores or verifies passwords itself.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ProviderConflictError, ProviderUnavailableError, type ProviderAdmin, type SessionProvider } from "./ports";
import type { VerifiedIdentity } from "./policy";

function isMissingSession(error: { name?: string; status?: number } | null): boolean {
  if (!error) return false;
  return error.name === "AuthSessionMissingError" || error.status === 401 || error.status === 403;
}

/** Wraps a cookie-bound Supabase server client. The identity comes only from provider-verified data. */
export function supabaseSessionProvider(client: SupabaseClient): SessionProvider {
  return {
    async getIdentity(): Promise<VerifiedIdentity | null> {
      // getClaims verifies the access token (signature + expiry); getUser asks the Auth server for current user state.
      const { data: claimsData, error: claimsError } = await client.auth.getClaims();
      if (claimsError) {
        if (isMissingSession(claimsError) || claimsError.name === "AuthInvalidJwtError") return null;
        throw new ProviderUnavailableError();
      }
      const claims = claimsData?.claims;
      if (!claims) return null;
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError) {
        if (isMissingSession(userError)) return null;
        throw new ProviderUnavailableError();
      }
      const user = userData.user;
      if (!user || user.id !== claims.sub || typeof claims.session_id !== "string") return null;
      const amr = Array.isArray(claims.amr) ? claims.amr : [];
      const times = amr
        .map((entry) => (typeof entry === "object" && entry && "timestamp" in entry ? Number(entry.timestamp) : Number.NaN))
        .filter((t) => Number.isFinite(t) && t > 0);
      return {
        subject: user.id,
        email: user.email ?? null,
        emailVerified: Boolean(user.email_confirmed_at),
        aal: claims.aal === "aal2" ? "aal2" : "aal1",
        sessionId: claims.session_id,
        authenticatedAt: times.length > 0 ? new Date(Math.min(...times) * 1000) : null,
        hasVerifiedTotp: (user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified"),
      };
    },
    async signOut() {
      // Revokes this session's refresh token at the provider and clears the cookies.
      await client.auth.signOut({ scope: "local" });
    },
  };
}

/** Privileged operations with the Supabase secret key. Server-side only; never reachable from the browser. */
export function supabaseProviderAdmin(opts: { url: string; secretKey: string; publishableKey: string; appOrigin: string }): ProviderAdmin {
  const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  const admin = createClient(opts.url, opts.secretKey, clientOptions);
  const publicClient = createClient(opts.url, opts.publishableKey, clientOptions);

  async function findUserIdByEmail(email: string): Promise<string | null> {
    // shortcut: linear scan of one page; fine for a three-founder workspace, revisit if users ever exceed 1,000.
    const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) throw new ProviderUnavailableError();
    return data.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
  }

  return {
    async upsertFounderUser(email, password, canReuse) {
      const existing = await findUserIdByEmail(email);
      if (existing) {
        // Never touch a provider user that is bound to a live AGI account (e.g. after a provider-side email change).
        if (!(await canReuse(existing))) throw new ProviderConflictError();
        // Re-onboarding: remove old factors so the new holder must enroll TOTP afresh.
        const { data: factors, error: listError } = await admin.auth.admin.mfa.listFactors({ userId: existing });
        if (listError) throw new ProviderUnavailableError();
        for (const f of factors?.factors ?? []) {
          const { error: delError } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: existing });
          if (delError) throw new ProviderUnavailableError();
        }
        const { error } = await admin.auth.admin.updateUserById(existing, { password, ban_duration: "none" });
        if (error) throw new ProviderUnavailableError();
        return { subject: existing };
      }
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: false });
      if (error || !data.user) throw new ProviderUnavailableError();
      return { subject: data.user.id };
    },
    async sendEmailVerification(email) {
      const { error } = await publicClient.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${opts.appOrigin}/auth/confirm` } });
      if (error) throw new ProviderUnavailableError();
    },
    async sendPasswordReset(email) {
      const { error } = await publicClient.auth.resetPasswordForEmail(email, { redirectTo: `${opts.appOrigin}/auth/confirm` });
      if (error) throw new ProviderUnavailableError();
    },
    async banUser(subject) {
      const { error } = await admin.auth.admin.updateUserById(subject, { ban_duration: "876000h" });
      if (error) throw new ProviderUnavailableError();
    },
  };
}
