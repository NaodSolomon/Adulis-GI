import type { Metadata } from "next";
import { signOutAction } from "@/app/(auth)/actions";
import { ConfirmDialog } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { ABSOLUTE_LIFETIME_MS, IDLE_TIMEOUT_MS } from "@/server/auth/policy";
import { requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Account" };

const fmt = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", dateStyle: "medium", timeStyle: "short" });

export default async function AccountPage() {
  const { identity, startedAt } = await requireFounderPage("full", "/settings/account");
  const endsAt = new Date(startedAt.getTime() + ABSOLUTE_LIFETIME_MS);
  return (
    <>
      <PageHeader title="Account and security" breadcrumbs={[{ href: "/dashboard", label: "Dashboard" }, { label: "Account" }]} />
      <Card title="Your account">
        <DetailList
          items={[
            { label: "Email", value: identity.email },
            { label: "Role", value: "Founder (equal permissions)" },
            { label: "Two-step verification", value: <StatusBadge tone="success">Authenticator app enabled</StatusBadge> },
          ]}
        />
      </Card>
      <Card title="Current session" footer={<ConfirmDialog triggerLabel="Sign out" title="Sign out of AGI?" description="You'll need your password and authenticator code to sign in again." confirmLabel="Sign out" action={signOutAction} />}>
        <DetailList
          items={[
            { label: "Signed in", value: `${fmt(startedAt)} (Addis Ababa time)` },
            { label: "Session ends by", value: `${fmt(endsAt)} (Addis Ababa time)` },
            { label: "Inactivity limit", value: `${IDLE_TIMEOUT_MS / 60_000} minutes` },
          ]}
        />
      </Card>
    </>
  );
}
