import { requireFounderPage } from "@/server/auth/runtime";
import { ResetPasswordForm } from "../forms";

// Reached from the recovery email. The recovery session must still pass membership, email and MFA checks.
export default async function ResetPasswordPage() {
  await requireFounderPage("full", "/reset-password");
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">Choose a new password</h1>
      <ResetPasswordForm />
    </>
  );
}
