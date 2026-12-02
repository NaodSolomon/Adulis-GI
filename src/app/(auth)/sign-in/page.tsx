import { getConfig } from "@/server/auth/runtime";
import { safeNextPath } from "@/server/auth/redirect";
import { SignInForm } from "../forms";
import { Notice } from "../ui";

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">Sign in</h1>
      {params.signed_out && <Notice tone="success">You have signed out.</Notice>}
      {params.reset && <Notice tone="success">Your password was changed. Sign in with the new password.</Notice>}
      {params.verified && <Notice tone="success">Your email address is confirmed. Sign in to continue.</Notice>}
      {getConfig() ? <SignInForm next={next} /> : <Notice tone="error">Sign-in is unavailable because the service is not configured.</Notice>}
    </>
  );
}
