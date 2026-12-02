import type { Metadata } from "next";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireFounderPage("full", "/dashboard");
  return (
    <>
      <PageHeader title="Dashboard" description="Overview of collected funding intelligence." />
      <Notice tone="warning" title="Foundation build">
        Don&apos;t store real confidential business data yet. The release gates for production data haven&apos;t passed.
      </Notice>
      <EmptyState title="No intelligence collected yet">
        The opportunity library and directories arrive in upcoming work orders. Figures here will be calculated from records you
        enter; nothing is estimated or pre-filled.
      </EmptyState>
    </>
  );
}
