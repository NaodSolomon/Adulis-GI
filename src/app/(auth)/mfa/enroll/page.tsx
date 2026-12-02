import { redirect } from "next/navigation";
import { safeNextPath } from "@/server/auth/redirect";
import { requireFounderPage } from "@/server/auth/runtime";
import { MfaEnrollFlow } from "../../forms";

export default async function MfaEnrollPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeNextPath((await searchParams).next);
  const { identity } = await requireFounderPage("mfa-setup", "/mfa/enroll");
  if (identity.aal === "aal2") redirect(next);
  if (identity.hasVerifiedTotp) redirect(`/mfa/challenge?next=${encodeURIComponent(next)}`);
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">Set up two-step verification</h1>
      <MfaEnrollFlow next={next} />
    </>
  );
}
