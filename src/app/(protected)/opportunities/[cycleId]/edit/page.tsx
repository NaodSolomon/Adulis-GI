import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { getOpportunity, listCategories } from "@/server/data/opportunities";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { OpportunityForm } from "../../forms";

export const metadata: Metadata = { title: "Edit opportunity" };

export default async function EditOpportunityPage({ params }: { params: Promise<{ cycleId: string }> }) {
  const { cycleId } = await params;
  await requireFounderPage("full", `/opportunities/${cycleId}/edit`);
  const sql = getSql()!;
  const [data, categories] = await Promise.all([getOpportunity(sql, cycleId), listCategories(sql)]);
  if (!data) notFound();
  const c = data.cycle;
  return (
    <>
      <PageHeader title={`Edit: ${c.master_name}`} breadcrumbs={[{ href: "/opportunities", label: "Opportunity library" }, { href: `/opportunities/${cycleId}`, label: c.master_name }, { label: "Edit" }]} />
      <OpportunityForm
        mode="edit"
        categories={categories}
        initialValues={{
          cycleId,
          cycleVersion: c.version,
          masterVersion: c.master_version,
          name: c.master_name,
          organizerName: c.organizer,
          officialUrl: c.master_url,
          description: c.master_description,
          recurrence: c.recurrence,
          cycleLabel: c.cycle_label,
          status: c.status,
          verification: c.verification,
          priority: c.priority,
          eligibility: c.eligibility,
          attendance: c.attendance,
          relocation: c.relocation,
          applicationUrl: c.application_url,
          summary: c.summary,
          eligibilityNotes: c.eligibility_notes,
          participationRequirements: c.participation_requirements,
          needsResearch: c.needs_research,
          categories: data.categories.map((x) => x.code as string),
          primaryCategory: (data.categories.find((x) => x.is_primary)?.code as string | undefined) ?? null,
        }}
      />
    </>
  );
}
