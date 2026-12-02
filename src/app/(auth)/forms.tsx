"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import {
  acceptInvitationAction, checkInvitationAction, requestPasswordResetAction, resendVerificationAction, resetPasswordAction,
  signInAction, startMfaEnrollmentAction, verifyMfaChallengeAction, verifyMfaEnrollmentAction,
  type EnrollmentState, type FormState,
} from "./actions";
import { Field, Notice, SubmitButton } from "./ui";

const initial: FormState = {};

function Feedback({ state }: { state: FormState }) {
  if (state.error) return <Notice tone="error">{state.error}</Notice>;
  if (state.message) return <Notice tone="success">{state.message}</Notice>;
  return null;
}

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <Feedback state={state} />
      <SubmitButton>Sign in</SubmitButton>
      <div className="flex justify-between text-sm">
        <Link className="text-teal-700 underline dark:text-teal-400" href="/forgot-password">Forgot password?</Link>
        <Link className="text-teal-700 underline dark:text-teal-400" href="/verify-email">Resend confirmation</Link>
      </div>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordResetAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Feedback state={state} />
      <SubmitButton>Send reset link</SubmitButton>
    </form>
  );
}

const passwordHint = "At least 12 characters, with uppercase and lowercase letters and a digit.";

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPasswordAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="New password" name="password" type="password" autoComplete="new-password" />
      <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" />
      <p className="text-xs text-slate-600 dark:text-slate-400">{passwordHint}</p>
      <Feedback state={state} />
      <SubmitButton>Change password</SubmitButton>
    </form>
  );
}

type InviteView = { state: "checking" } | { state: "valid"; email: string } | { state: "expired" | "invalid" | "unavailable" };

/** Reads the token from the URL fragment (never sent to the server in the URL) and removes it from the address bar. */
export function InviteFlow() {
  const [token, setToken] = useState("");
  const [view, setView] = useState<InviteView>({ state: "checking" });
  const [state, action] = useActionState(acceptInvitationAction, initial);

  useEffect(() => {
    const value = window.location.hash.replace(/^#/, "");
    window.history.replaceState(null, "", window.location.pathname);
    checkInvitationAction(value).then(
      (result) => {
        setToken(value);
        setView(result);
      },
      () => setView({ state: "unavailable" }),
    );
  }, []);

  if (view.state === "checking") return <Notice>Checking your invitation…</Notice>;
  if (view.state !== "valid") {
    const messages = {
      expired: "This invitation has expired. Ask a founder for a new one.",
      unavailable: "The service is temporarily unavailable. Please try again later.",
      invalid: "This invitation is invalid or has already been used.",
    };
    return <Notice tone="error">{messages[view.state]}</Notice>;
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm">
        Create the password for <strong>{view.email}</strong>. You&apos;ll then confirm your email address and set up an authenticator app.
      </p>
      <input type="hidden" name="token" value={token} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" />
      <p className="text-xs text-slate-600 dark:text-slate-400">{passwordHint}</p>
      <Feedback state={state} />
      <SubmitButton>Accept invitation</SubmitButton>
    </form>
  );
}

export function ResendVerificationForm() {
  const [state, action] = useActionState(resendVerificationAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Feedback state={state} />
      <SubmitButton>Send a new confirmation link</SubmitButton>
    </form>
  );
}

export function MfaEnrollFlow({ next }: { next: string }) {
  const [current, start] = useActionState(startMfaEnrollmentAction, {} as EnrollmentState);
  const [verified, verify] = useActionState(verifyMfaEnrollmentAction, initial);

  if (!current.factorId) {
    return (
      <form action={start} className="flex flex-col gap-4">
        <p className="text-sm">AGI requires an authenticator app (such as an authenticator on your phone) for every sign-in.</p>
        <Feedback state={current} />
        <SubmitButton>Set up authenticator</SubmitButton>
      </form>
    );
  }
  return (
    <form action={verify} className="flex flex-col gap-4">
      <p className="text-sm">Scan this code with your authenticator app, or enter the key manually, then type the 6-digit code it shows.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- provider-generated SVG data URI */}
      <img src={current.qrCode} alt="Authenticator setup QR code" className="mx-auto h-48 w-48 rounded bg-white p-2" />
      <p className="break-all rounded bg-slate-100 px-3 py-2 font-mono text-sm dark:bg-slate-800">{current.secret}</p>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="factorId" value={current.factorId} />
      <Field label="6-digit code" name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" />
      <Feedback state={verified} />
      <SubmitButton>Verify and continue</SubmitButton>
    </form>
  );
}

export function MfaChallengeForm({ next }: { next: string }) {
  const [state, action] = useActionState(verifyMfaChallengeAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="6-digit code" name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" />
      <Feedback state={state} />
      <SubmitButton>Verify</SubmitButton>
    </form>
  );
}
