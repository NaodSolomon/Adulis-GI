// Every page in this group must ALSO call requireFounderPage itself (enforced by tests/unit/route-inventory.test.ts);
// layouts render in parallel with pages, so this layout check is defence in depth, not the only guard.
import { AppShell } from "@/components/shell/app-shell";
import { requireFounderPage } from "@/server/auth/runtime";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { identity } = await requireFounderPage("full", "/dashboard");
  return <AppShell email={identity.email ?? ""}>{children}</AppShell>;
}
