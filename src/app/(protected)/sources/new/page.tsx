import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { requireFounderPage } from "@/server/auth/runtime";
import { SourceForm } from "../../knowledge-forms";

export const metadata: Metadata = { title: "New source" };

export default async function NewSourcePage() {
  await requireFounderPage("full", "/sources/new");
  return (
    <>
      <PageHeader title="New source" breadcrumbs={[{ href: "/sources", label: "Sources" }, { label: "New" }]} description="Record a link or paste the text. Files can be attached after saving." />
      <SourceForm />
    </>
  );
}
