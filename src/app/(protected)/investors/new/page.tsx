import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { requireFounderPage } from "@/server/auth/runtime";
import { InvestorForm } from "../../directory-forms";

export const metadata: Metadata = { title: "New investor" };

export default async function NewInvestorPage() {
  await requireFounderPage("full", "/investors/new");
  return (
    <>
      <PageHeader title="New investor" breadcrumbs={[{ href: "/investors", label: "Investors" }, { label: "New" }]} description="Only the name is required; unknown details stay unknown." />
      <InvestorForm />
    </>
  );
}
