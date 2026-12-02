import { redirect } from "next/navigation";
import { safeNextPath } from "@/server/auth/redirect";
import { requireFounderPage } from "@/server/auth/runtime";
import { MfaChallengeForm } from "../../forms";

export default async function MfaChallengePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeNextPath((await searchParams).next);
  const { identity } = await requireFounderPage("mfa-setup", "/mfa/challenge");
  if (identity.aal === "aal2") redirect(next);
  if (!identity.hasVerifiedTotp) redirect(`/mfa/enroll?next=${encodeURIComponent(next)}`);
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">Two-step verification</h1>
      <p className="text-sm">Enter the 6-digit code from your authenticator app.</p>
      <MfaChallengeForm next={next} />
    </>
  );
}
