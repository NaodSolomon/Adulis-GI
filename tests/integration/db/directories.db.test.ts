// Category: REAL PostgreSQL. AGI-L1-003 investor and organization directories (synthetic data only).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import {
  addInvestorDetail, attachEvidence, createInvestor, createOrganization, getInvestor, getOrganization, listInvestors, listOrganizations,
  removeInvestorDetail, setRecordArchived, updateInvestor, updateOrganization,
} from "@/server/data/directories";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let founder: string;

beforeAll(async () => {
  db = await createTestDb();
  [{ id: founder }] = (await db.owner<{ id: string }[]>`insert into agi.account (auth_subject, email) values (gen_random_uuid(), 'dir@example.invalid') returning id`) as unknown as [{ id: string }];
});
afterAll(async () => {
  await db?.drop();
});

describe("organizations", () => {
  it("creates, prevents duplicate names, edits with conflict detection, archives and restores", async () => {
    const { id } = await createOrganization(db.runtime, founder, { name: "Synthetic Development Bank", orgType: "development_institution", countryCode: "ci" });
    await expect(createOrganization(db.runtime, founder, { name: "  synthetic   development BANK " })).rejects.toBeInstanceOf(ValidationError);
    const o = (await getOrganization(db.runtime, id))!.org;
    expect(o).toMatchObject({ country_code: "CI", org_type: "development_institution", website: null });
    await updateOrganization(db.runtime, founder, { id, version: o.version, name: "Synthetic Development Bank", description: "Updated" });
    await expect(updateOrganization(db.runtime, founder, { id, version: o.version, name: "Stale" })).rejects.toBeInstanceOf(ConflictError);
    const v = (await getOrganization(db.runtime, id))!.org.version;
    await setRecordArchived(db.runtime, founder, "organization", { id, version: v, archived: true });
    expect((await listOrganizations(db.runtime, { q: "Synthetic Development Bank" })).total).toBe(0);
    expect((await listOrganizations(db.runtime, { q: "Synthetic Development Bank", archived: "1" })).total).toBe(1);
  });

  it("validates website and country formats", async () => {
    await expect(createOrganization(db.runtime, founder, { name: "Bad site", website: "ftp://x" })).rejects.toBeInstanceOf(ValidationError);
    await expect(createOrganization(db.runtime, founder, { name: "Bad country", countryCode: "ETH" })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("investors", () => {
  it("keeps the investor identity distinct from its organization and reuses an existing organization record", async () => {
    const { id: orgId } = await createOrganization(db.runtime, founder, { name: "Synthetic Capital Partners", orgType: "investor_firm" });
    const { id } = await createInvestor(db.runtime, founder, { name: "Synthetic Capital Fund I", investorType: "venture_capital", organizationName: "synthetic capital partners", checkMin: "50000", checkMax: "250000", currency: "usd" });
    const inv = (await getInvestor(db.runtime, id))!.investor;
    expect(inv).toMatchObject({ organization_id: orgId, check_min: "50000.00", check_max: "250000.00", currency: "USD" });
    const org = (await getOrganization(db.runtime, orgId))!;
    expect(org.investors.map((x) => x.id)).toEqual([id]);
    expect((await listOrganizations(db.runtime, { q: "Synthetic Capital Partners" })).total).toBe(1); // not duplicated
  });

  it("keeps unknown cheque sizes unknown and validates ranges and currency", async () => {
    const { id } = await createInvestor(db.runtime, founder, { name: "Synthetic Angel" });
    expect((await getInvestor(db.runtime, id))!.investor).toMatchObject({ investor_type: "unknown", check_min: null, check_max: null, currency: null });
    await expect(createInvestor(db.runtime, founder, { name: "No currency", checkMin: "1000" })).rejects.toBeInstanceOf(ValidationError);
    await expect(createInvestor(db.runtime, founder, { name: "Bad range", checkMin: "9", checkMax: "1", currency: "USD" })).rejects.toBeInstanceOf(ValidationError);
    const v = (await getInvestor(db.runtime, id))!.investor.version;
    await updateInvestor(db.runtime, founder, { id, version: v, name: "Synthetic Angel", thesis: "Marketplaces in East Africa" });
    await expect(updateInvestor(db.runtime, founder, { id, version: v, name: "Stale" })).rejects.toBeInstanceOf(ConflictError);
  });

  it("manages preferences (replace on re-add), public contacts and append-only manual relevance assessments", async () => {
    const { id } = await createInvestor(db.runtime, founder, { name: "Synthetic Impact Fund", investorType: "impact_fund" });
    await addInvestorDetail(db.runtime, founder, "preference", { investorId: id, dimension: "stage", code: "seed", preference: "preferred" });
    await addInvestorDetail(db.runtime, founder, "preference", { investorId: id, dimension: "stage", code: "seed", preference: "accepted" });
    await addInvestorDetail(db.runtime, founder, "preference", { investorId: id, dimension: "geography", code: "ET" });
    await addInvestorDetail(db.runtime, founder, "contact", { investorId: id, kind: "pitch_form", value: "https://example.invalid/pitch", official: "on" });
    await expect(addInvestorDetail(db.runtime, founder, "contact", { investorId: id, kind: "email", value: "not-an-email" })).rejects.toBeInstanceOf(ValidationError);
    await expect(addInvestorDetail(db.runtime, founder, "contact", { investorId: id, kind: "website", value: "javascript:alert(1)" })).rejects.toBeInstanceOf(ValidationError);
    await addInvestorDetail(db.runtime, founder, "assessment", { investorId: id, relevance: "medium", rationale: "Stage fits" });
    await addInvestorDetail(db.runtime, founder, "assessment", { investorId: id, relevance: "high" });
    const d = (await getInvestor(db.runtime, id))!;
    expect(d.preferences.map((p) => `${p.dimension}:${p.code}:${p.preference}`).sort()).toEqual(["geography:ET:preferred", "stage:seed:accepted"]);
    expect(d.contacts[0]).toMatchObject({ kind: "pitch_form", is_official_channel: true });
    expect(d.assessments.map((a) => a.relevance)).toEqual(["high", "medium"]); // newest first; history kept
    expect((await listInvestors(db.runtime, { q: "Synthetic Impact Fund" })).rows[0]!.relevance).toBe("high");
    await removeInvestorDetail(db.runtime, founder, "preference", { investorId: id, dimension: "geography", code: "ET" });
    await expect(removeInvestorDetail(db.runtime, founder, "contact", { investorId: id, id: crypto.randomUUID() })).rejects.toBeInstanceOf(NotFoundError);
    await expect(db.runtime`update agi.investor_assessment set relevance = 'low' where investor_id = ${id}`).rejects.toMatchObject({ code: "42501" });
  });

  it("filters by type and searches name, thesis and organization", async () => {
    await createInvestor(db.runtime, founder, { name: "Synthetic Gov Fund", investorType: "government_fund", thesis: "agritech" });
    expect((await listInvestors(db.runtime, { type: "government_fund", q: "Synthetic Gov" })).total).toBe(1);
    expect((await listInvestors(db.runtime, { type: "angel", q: "Synthetic Gov" })).total).toBe(0);
    expect((await listInvestors(db.runtime, { q: "agritech" })).total).toBe(1);
  });

  it("attaches evidence to exactly the intended record", async () => {
    const { id } = await createInvestor(db.runtime, founder, { name: "Synthetic Evidence Investor" });
    await attachEvidence(db.runtime, founder, "investor", { targetId: id, title: "Fund website", url: "https://example.invalid/fund", excerpt: "Invests in seed-stage marketplaces" });
    await expect(attachEvidence(db.runtime, founder, "investor", { targetId: id, title: "No source" })).rejects.toBeInstanceOf(ValidationError);
    const d = (await getInvestor(db.runtime, id))!;
    expect(d.evidence).toHaveLength(1);
    expect(d.evidence[0]).toMatchObject({ title: "Fund website", excerpt: "Invests in seed-stage marketplaces" });
  });
});
