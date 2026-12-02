"use server";
// Authentication Server Actions. Each action: same-origin check, rate limit, strict validation,
// generic errors (no account enumeration), audit without secrets.
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import { endCurrentSession } from "@/server/auth/access";
import { emailSchema, inspectInvitation, passwordSchema, redeemInvitation } from "@/server/auth/membership";
import { consumeRateLimit, RATE_RULES } from "@/server/auth/rate-limit";
import { safeNextPath } from "@/server/auth/redirect";
import {
  getProviderAdmin, getSessionProvider, getSql, getSupabase, isSameOrigin, requestMeta, requireFounderPage,
} from "@/server/auth/runtime";
import { hashIdentifier, normalizeEmail } from "@/server/auth/tokens";

export interface FormState {
  error?: string;
  message?: string;
}

const UNAVAILABLE: FormState = { error: "The service is temporarily unavailable. Please try again later." };
const TOO_MANY: FormState = { error: "Too many attempts. Please wait a few minutes and try again." };
const BAD_REQUEST: FormState = { error: "The request could not be verified. Reload the page and try again." };
const codeSchema = z.string().regex(/^\d{6}$/);

const field = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
};

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const sql = getSql();
  const supabase = await getSupabase();
  if (!sql || !supabase) return UNAVAILABLE;
  const email = normalizeEmail(field(form, "email"));
  const password = field(form, "password");
  const next = safeNextPath(field(form, "next"));
  const { requestId, clientKey } = await requestMeta();
  if (!emailSchema.safeParse(email).success || password.length === 0 || password.length > 128) {
    return { error: "Email or password is incorrect." };
  }
  const allowed =
    (await consumeRateLimit(sql, "sign-in:email", email, RATE_RULES.signInPerEmail)) &&
    (await consumeRateLimit(sql, "sign-in:client", clientKey, RATE_RULES.signInPerClient));
  if (!allowed) return TOO_MANY;

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await recordAudit(sql, { actorType: "anonymous", action: "auth.sign_in", outcome: "denied", requestId, diff: { email_ref: hashIdentifier("audit:email", email).slice(0, 16) } });
    // Supabase reports unconfirmed email only after the password matched, so this does not enable enumeration.
    if (error.code === "email_not_confirmed") return { error: "Confirm your email address first. Check your inbox, or request a new link below." };
    return { error: "Email or password is incorrect." };
  }
  await recordAudit(sql, { actorType: "anonymous", action: "auth.sign_in", outcome: "success", requestId, diff: { email_ref: hashIdentifier("audit:email", email).slice(0, 16) } });
  redirect(next);
}

export async function requestPasswordResetAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const sql = getSql();
  const admin = getProviderAdmin();
  if (!sql || !admin) return UNAVAILABLE;
  const email = normalizeEmail(field(form, "email"));
  const generic: FormState = { message: "If an account exists for that address, a reset link is on its way." };
  if (!emailSchema.safeParse(email).success) return generic;
  if (!(await consumeRateLimit(sql, "reset:email", email, RATE_RULES.passwordResetPerEmail))) return generic;
  // Only AGI members get reset emails; the response is identical either way.
  const [member] = await sql`select 1 from agi.account where email = ${email} and status = 'active'`;
  // Sent after the response so members and non-members are indistinguishable by timing.
  if (member) after(() => admin.sendPasswordReset(email).catch(() => undefined));
  return generic;
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const { accountId } = await requireFounderPage("full", "/reset-password");
  const sql = getSql();
  const supabase = await getSupabase();
  const provider = await getSessionProvider();
  if (!sql || !supabase || !provider) return UNAVAILABLE;
  const password = field(form, "password");
  if (password !== field(form, "confirm")) return { error: "The passwords do not match." };
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Choose a stronger password." };
  const { error } = await supabase.auth.updateUser({ password });
  const { requestId } = await requestMeta();
  await recordAudit(sql, { actorType: "account", actorId: accountId, action: "auth.password_reset", outcome: error ? "failure" : "success", requestId });
  if (error) return { error: "The password could not be changed. Try again or request a new reset link." };
  await endCurrentSession(sql, provider, requestId);
  redirect("/sign-in?reset=1");
}

export async function checkInvitationAction(token: string): Promise<{ state: "valid"; email: string } | { state: "expired" | "invalid" | "unavailable" }> {
  if (!(await isSameOrigin())) return { state: "invalid" };
  const sql = getSql();
  if (!sql) return { state: "unavailable" };
  const { clientKey } = await requestMeta();
  if (!(await consumeRateLimit(sql, "invite:client", clientKey, RATE_RULES.invitationPerClient))) return { state: "invalid" };
  const result = await inspectInvitation(sql, typeof token === "string" ? token : "");
  return result.state === "valid" ? { state: "valid", email: result.email } : { state: result.state };
}

export async function acceptInvitationAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const sql = getSql();
  const admin = getProviderAdmin();
  if (!sql || !admin) return UNAVAILABLE;
  const { requestId, clientKey } = await requestMeta();
  if (!(await consumeRateLimit(sql, "invite:client", clientKey, RATE_RULES.invitationPerClient))) return TOO_MANY;
  const password = field(form, "password");
  if (password !== field(form, "confirm")) return { error: "The passwords do not match." };
  const result = await redeemInvitation(sql, admin, { token: field(form, "token"), password, requestId });
  if (result.ok) redirect(result.verificationEmailSent ? "/verify-email?sent=1" : "/verify-email");
  switch (result.reason) {
    case "weak_password":
      return { error: result.message ?? "Choose a stronger password." };
    case "expired":
      return { error: "This invitation has expired. Ask a founder for a new one." };
    case "in_progress":
      return { error: "This invitation is already being used. Wait a few minutes before trying again." };
    case "provider_error":
      return { error: "Your account could not be created right now. Please try again." };
    default:
      return { error: "This invitation is invalid or has already been used." };
  }
}

export async function resendVerificationAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const sql = getSql();
  const admin = getProviderAdmin();
  if (!sql || !admin) return UNAVAILABLE;
  const email = normalizeEmail(field(form, "email"));
  const generic: FormState = { message: "If that address belongs to an account awaiting confirmation, a new link is on its way." };
  if (!emailSchema.safeParse(email).success) return generic;
  if (!(await consumeRateLimit(sql, "verify:email", email, RATE_RULES.verificationResendPerEmail))) return generic;
  const [member] = await sql`select 1 from agi.account where email = ${email} and status = 'active'`;
  if (member) after(() => admin.sendEmailVerification(email).catch(() => undefined));
  return generic;
}

export interface EnrollmentState extends FormState {
  factorId?: string;
  qrCode?: string;
  secret?: string;
}

export async function startMfaEnrollmentAction(): Promise<EnrollmentState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const { identity, accountId } = await requireFounderPage("mfa-setup", "/mfa/enroll");
  if (identity.hasVerifiedTotp) redirect("/mfa/challenge");
  const supabase = await getSupabase();
  const sql = getSql();
  if (!supabase || !sql) return UNAVAILABLE;
  // Remove abandoned, never-verified factors before enrolling a new one.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "AGI authenticator" });
  if (error || !data) return { error: "Authenticator setup could not start. Please try again." };
  await recordAudit(sql, { actorType: "account", actorId: accountId, action: "mfa.enroll_started", outcome: "success", requestId: (await requestMeta()).requestId });
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

async function verifyTotp(factorId: string, code: string, accountId: string, action: string): Promise<FormState | null> {
  const supabase = await getSupabase();
  const sql = getSql();
  if (!supabase || !sql) return UNAVAILABLE;
  if (!(await consumeRateLimit(sql, "mfa:account", accountId, RATE_RULES.mfaPerAccount))) return TOO_MANY;
  if (!codeSchema.safeParse(code).success) return { error: "Enter the 6-digit code from your authenticator app." };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  await recordAudit(sql, { actorType: "account", actorId: accountId, action, outcome: error ? "denied" : "success", requestId: (await requestMeta()).requestId });
  if (error) return { error: "That code is not valid. Check your authenticator app and try again." };
  return null;
}

export async function verifyMfaEnrollmentAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const { accountId } = await requireFounderPage("mfa-setup", "/mfa/enroll");
  const factorId = field(form, "factorId");
  // The provider only verifies factors that belong to the signed-in user, so a forged id fails there.
  if (!z.uuid().safeParse(factorId).success) return { error: "Authenticator setup expired. Start again." };
  const failure = await verifyTotp(factorId, field(form, "code"), accountId, "mfa.enrolled");
  if (failure) return failure;
  redirect(safeNextPath(field(form, "next")));
}

export async function verifyMfaChallengeAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isSameOrigin())) return BAD_REQUEST;
  const { accountId } = await requireFounderPage("mfa-setup", "/mfa/challenge");
  const supabase = await getSupabase();
  if (!supabase) return UNAVAILABLE;
  const { data } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp.find((f) => f.status === "verified");
  if (!factor) redirect("/mfa/enroll");
  const failure = await verifyTotp(factor.id, field(form, "code"), accountId, "mfa.challenge");
  if (failure) return failure;
  redirect(safeNextPath(field(form, "next")));
}

export async function signOutAction(): Promise<void> {
  if (!(await isSameOrigin())) redirect("/access?reason=unauthorized");
  const sql = getSql();
  const provider = await getSessionProvider();
  if (sql && provider) await endCurrentSession(sql, provider, (await requestMeta()).requestId);
  redirect("/sign-in?signed_out=1");
}
