import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { getSource } from "@/server/data/sources";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { SourceForm } from "../../../knowledge-forms";

export const metadata: Metadata = { title: "Edit source" };

export default async function EditSourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireFounderPage("full", `/sources/${id}/edit`);
  const data = await getSource(getSql()!, id);
  if (!data) notFound();
  const s = data.source;
  return (
    <>
      <PageHeader title={`Edit: ${s.title}`} breadcrumbs={[{ href: "/sources", label: "Sources" }, { href: `/sources/${id}`, label: String(s.title) }, { label: "Edit" }]} description="Title, link and publisher only. Content changes are recorded as new revisions." />
      <SourceForm initialValues={{ id, version: s.version, kind: s.kind, title: s.title, url: s.url, publisher: s.publisher }} />
    </>
  );
}
