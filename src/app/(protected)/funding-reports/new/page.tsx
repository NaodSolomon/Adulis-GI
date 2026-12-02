import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { requireFounderPage } from "@/server/auth/runtime";
import { ReportForm } from "../../directory-forms";

export const metadata: Metadata = { title: "New funding report" };

export default async function NewFundingReportPage() {
  await requireFounderPage("full", "/funding-reports/new");
  return (
    <>
      <PageHeader title="New funding report" breadcrumbs={[{ href: "/funding-reports", label: "Funding reports" }, { label: "New" }]} description="Only the title is required. Add statistics after saving, exactly as the report publishes them." />
      <ReportForm />
    </>
  );
}
