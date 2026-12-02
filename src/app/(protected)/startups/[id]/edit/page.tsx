import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { getStartup } from "@/server/data/market";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { StartupForm } from "../../../directory-forms";

export const metadata: Metadata = { title: "Edit startup" };

export default async function EditStartupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireFounderPage("full", `/startups/${id}/edit`);
  const data = await getStartup(getSql()!, id);
  if (!data) notFound();
  const s = data.startup;
  return (
    <>
      <PageHeader title={`Edit: ${s.name}`} breadcrumbs={[{ href: "/startups", label: "Startups" }, { href: `/startups/${id}`, label: String(s.name) }, { label: "Edit" }]} />
      <StartupForm initialValues={{ id, version: s.version, name: s.name, website: s.website, founded_year: s.founded_year, country_code: s.country_code, sector: s.sector, description: s.description, business_model: s.business_model, operating_status: s.operating_status, funding_stage: s.funding_stage, relevance: s.relevance }} />
    </>
  );
}
