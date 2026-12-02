import Link from "next/link";
import { ResendVerificationForm } from "../forms";
import { Notice } from "../ui";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { sent } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">Confirm your email address</h1>
      {sent ? (
        <Notice tone="success">Your account is created. We sent a confirmation link to your email address.</Notice>
      ) : (
        <Notice>You need to confirm your email address before you can use AGI.</Notice>
      )}
      <p className="text-sm">Didn&apos;t get the email? Check spam, or request another link.</p>
      <ResendVerificationForm />
      <Link className="text-sm text-accent underline underline-offset-2" href="/sign-in">Back to sign in</Link>
    </>
  );
}
