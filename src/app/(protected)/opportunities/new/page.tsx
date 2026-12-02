import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { listCategories } from "@/server/data/opportunities";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { OpportunityForm } from "../forms";

export const metadata: Metadata = { title: "New opportunity" };

export default async function NewOpportunityPage() {
  await requireFounderPage("full", "/opportunities/new");
  const categories = await listCategories(getSql()!);
  return (
    <>
      <PageHeader title="New opportunity" breadcrumbs={[{ href: "/opportunities", label: "Opportunity library" }, { label: "New" }]} description="Only the programme name and cycle label are required. Leave anything you don't know empty: it will show as unknown." />
      <OpportunityForm categories={categories} mode="create" />
    </>
  );
}
