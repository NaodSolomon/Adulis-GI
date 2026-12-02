import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { requireFounderPage } from "@/server/auth/runtime";
import { StartupForm } from "../../directory-forms";

export const metadata: Metadata = { title: "New startup" };

export default async function NewStartupPage() {
  await requireFounderPage("full", "/startups/new");
  return (
    <>
      <PageHeader title="New startup" breadcrumbs={[{ href: "/startups", label: "Startups" }, { label: "New" }]} description="Only the name is required; unknown status, stage and figures stay unknown." />
      <StartupForm />
    </>
  );
}
