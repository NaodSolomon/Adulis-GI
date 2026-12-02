// Company profile (AGI-L1-006): every save is a new immutable profile_version; company_profile points at the active one.
// Lost updates are prevented by saving against the version the editor started from.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import { FUNDING_STAGES } from "./market";
import { ConflictError, optionalCountry, optionalText, parseOrThrow, withFounder } from "./common";

export const REGISTRATION_STATUSES = ["registered", "in_progress", "not_started", "unknown"] as const;

export interface ProfileVersion {
  id: string; version: number; legal_name: string | null; registration_status: string; incorporation_country: string | null;
  funding_stage: string; sectors: string[]; description: string | null; author: string | null; created_at: Date;
}

export async function getProfile(sql: Sql): Promise<{ active: ProfileVersion | null; history: ProfileVersion[] }> {
  const history = await sql<ProfileVersion[]>`
    select v.id, v.version, v.legal_name, v.registration_status, v.incorporation_country, v.funding_stage, v.sectors, v.description, a.email as author, v.created_at
      from agi.profile_version v left join agi.account a on a.id = v.authored_by order by v.version desc limit 100`;
  const [p] = await sql<{ active_version_id: string | null }[]>`select active_version_id from agi.company_profile where id = 1`;
  return { active: history.find((h) => h.id === p?.active_version_id) ?? null, history };
}

const profileSchema = z.object({
  basedOn: z.coerce.number().int().min(0),
  legalName: optionalText(300),
  registrationStatus: z.enum(REGISTRATION_STATUSES).default("unknown"),
  incorporationCountry: optionalCountry,
  fundingStage: z.enum(FUNDING_STAGES).default("unknown"),
  sectors: z.preprocess(
    (v) => (typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : v ?? []),
    z.array(z.string().max(80)).max(20),
  ).transform((a) => [...new Set(a)]),
  description: optionalText(10_000),
});

export async function saveProfile(sql: Sql, actor: string, input: unknown): Promise<{ version: number }> {
  const v = parseOrThrow(profileSchema, input);
  return withFounder(sql, actor, async (tx) => {
    await tx`insert into agi.company_profile (id) values (1) on conflict do nothing`;
    await tx`select 1 from agi.company_profile where id = 1 for update`;
    const [cur] = await tx<{ n: number }[]>`select coalesce(max(version), 0)::int as n from agi.profile_version`;
    if (cur!.n !== v.basedOn) throw new ConflictError();
    const next = v.basedOn + 1;
    const [row] = await tx<{ id: string }[]>`
      insert into agi.profile_version (version, legal_name, registration_status, incorporation_country, funding_stage, sectors, description, authored_by)
      values (${next}, ${v.legalName}, ${v.registrationStatus}, ${v.incorporationCountry}, ${v.fundingStage}, ${v.sectors}, ${v.description}, ${actor}) returning id`;
    await tx`update agi.company_profile set active_version_id = ${row!.id}, updated_at = now() where id = 1`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "company_profile.saved", targetType: "profile_version", targetId: row!.id, outcome: "success" });
    return { version: next };
  });
}
