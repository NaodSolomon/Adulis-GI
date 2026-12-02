import Link from "next/link";
import { ForgotPasswordForm } from "../forms";

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <p className="text-sm">Enter your account email. If it belongs to an AGI account, we&apos;ll send a reset link.</p>
      <ForgotPasswordForm />
      <Link className="text-sm text-teal-700 underline dark:text-teal-400" href="/sign-in">Back to sign in</Link>
    </>
  );
}
