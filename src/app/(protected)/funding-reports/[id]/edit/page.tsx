import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isoDate } from "@/components/directory";
import { PageHeader } from "@/components/ui/layout";
import { getReport } from "@/server/data/market";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { ReportForm } from "../../../directory-forms";

export const metadata: Metadata = { title: "Edit funding report" };

export default async function EditFundingReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireFounderPage("full", `/funding-reports/${id}/edit`);
  const data = await getReport(getSql()!, id);
  if (!data) notFound();
  const r = data.report;
  return (
    <>
      <PageHeader title={`Edit: ${r.title}`} breadcrumbs={[{ href: "/funding-reports", label: "Funding reports" }, { href: `/funding-reports/${id}`, label: String(r.title) }, { label: "Edit" }]} />
      <ReportForm initialValues={{ id, version: r.version, title: r.title, publisher: r.publisher, published_on: isoDate(r.published_on), period_start: isoDate(r.period_start), period_end: isoDate(r.period_end), methodology: r.methodology, url: r.url }} />
    </>
  );
}
