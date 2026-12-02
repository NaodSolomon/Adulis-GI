import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { getOrganization } from "@/server/data/directories";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { OrganizationForm } from "../../../directory-forms";

export const metadata: Metadata = { title: "Edit organization" };

export default async function EditOrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireFounderPage("full", `/organizations/${id}/edit`);
  const data = await getOrganization(getSql()!, id);
  if (!data) notFound();
  const o = data.org;
  return (
    <>
      <PageHeader title={`Edit: ${o.name}`} breadcrumbs={[{ href: "/organizations", label: "Organizations" }, { href: `/organizations/${id}`, label: String(o.name) }, { label: "Edit" }]} />
      <OrganizationForm initialValues={{ id, version: o.version, name: o.name, org_type: o.org_type, website: o.website, country_code: o.country_code, description: o.description }} />
    </>
  );
}
