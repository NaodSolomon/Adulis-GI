import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { getInvestor } from "@/server/data/directories";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { InvestorForm } from "../../../directory-forms";

export const metadata: Metadata = { title: "Edit investor" };

export default async function EditInvestorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireFounderPage("full", `/investors/${id}/edit`);
  const data = await getInvestor(getSql()!, id);
  if (!data) notFound();
  const i = data.investor;
  return (
    <>
      <PageHeader title={`Edit: ${i.name}`} breadcrumbs={[{ href: "/investors", label: "Investors" }, { href: `/investors/${id}`, label: String(i.name) }, { label: "Edit" }]} />
      <InvestorForm initialValues={{ id, version: i.version, name: i.name, investor_type: i.investor_type, organization: i.organization, thesis: i.thesis, website: i.website, check_min: i.check_min, check_max: i.check_max, currency: i.currency }} />
    </>
  );
}
