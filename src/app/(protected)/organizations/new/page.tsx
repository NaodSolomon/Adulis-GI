import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { requireFounderPage } from "@/server/auth/runtime";
import { OrganizationForm } from "../../directory-forms";

export const metadata: Metadata = { title: "New organization" };

export default async function NewOrganizationPage() {
  await requireFounderPage("full", "/organizations/new");
  return (
    <>
      <PageHeader title="New organization" breadcrumbs={[{ href: "/organizations", label: "Organizations" }, { label: "New" }]} />
      <OrganizationForm />
    </>
  );
}
