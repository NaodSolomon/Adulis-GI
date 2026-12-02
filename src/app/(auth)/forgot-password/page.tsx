import Link from "next/link";
import { ForgotPasswordForm } from "../forms";

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">Reset your password</h1>
      <p className="text-sm">Enter your account email. If it belongs to an AGI account, we&apos;ll send a reset link.</p>
      <ForgotPasswordForm />
      <Link className="text-sm text-accent underline underline-offset-2" href="/sign-in">Back to sign in</Link>
    </>
  );
}
