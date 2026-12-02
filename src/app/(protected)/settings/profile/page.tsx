import type { Metadata } from "next";
import { Notice } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { getProfile, type ProfileVersion } from "@/server/data/profile";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Company profile" };

const FIELDS: [keyof ProfileVersion, string][] = [
  ["legal_name", "Legal name"], ["registration_status", "Registration status"], ["incorporation_country", "Country of incorporation"],
  ["funding_stage", "Funding stage"], ["sectors", "Sectors"], ["description", "Description"],
];
const show = (v: unknown) => (Array.isArray(v) ? (v.length ? v.join(", ") : "none") : v === null || v === "" ? "empty" : /^[a-z_]+$/.test(String(v)) ? label(String(v)) : String(v));

export default async function CompanyProfilePage() {
  await requireFounderPage("full", "/settings/profile");
  const { active, history } = await getProfile(getSql()!);
  const a = active;
  return (
    <>
      <PageHeader title="Company profile" description="Adulis facts used when you assess eligibility by hand. Every save is kept as a version." />
      <Notice tone="warning">Until the Level 1 release gate passes, enter synthetic or non-confidential details only.</Notice>
      <Card title={a ? `Current profile (version ${a.version})` : "No profile saved yet"}>
        <ProfileForm initialValues={{ basedOn: history[0]?.version ?? 0, legal_name: a?.legal_name ?? null, registration_status: a?.registration_status ?? "unknown", incorporation_country: a?.incorporation_country ?? null, funding_stage: a?.funding_stage ?? "unknown", sectors: a?.sectors ?? [], description: a?.description ?? null }} />
      </Card>
      <Card title="Version history">
        {history.length === 0 ? <p className="text-fg-muted">No versions yet.</p> : (
          <ol className="flex flex-col gap-2 text-sm">{history.map((v, i) => {
            const prev = history[i + 1];
            const changed = prev ? FIELDS.filter(([k]) => JSON.stringify(v[k]) !== JSON.stringify(prev[k])) : [];
            return (
              <li key={v.id}>
                <span className="font-medium">Version {v.version}</span> · {v.created_at.toISOString().slice(0, 16).replace("T", " ")} UTC · {v.author ?? "unknown"}
                {!prev ? <span> · first version</span> : changed.length === 0 ? <span className="text-fg-muted"> · no field changes</span> : (
                  <ul className="ml-4 list-disc">{changed.map(([k, t]) => <li key={k}>{t}: <span className="text-fg-muted">{show(prev[k])}</span> → {show(v[k])}</li>)}</ul>
                )}
              </li>
            );
          })}</ol>
        )}
      </Card>
    </>
  );
}
