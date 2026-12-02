"use client";
import { useActionState } from "react";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { options } from "@/lib/labels";
import {
  addInvestorDetailAction, addStartupDetailAction, addStatisticAction, attachEvidenceAction, saveInvestorAction, saveOrganizationAction,
  saveReportAction, saveStartupAction,
} from "./directory-actions";

const initial: ActionState = {};
const val = (s: ActionState, k: string, fallback: string | null | undefined = "") => s.values?.[k] ?? fallback ?? "";
const err = (s: ActionState, k: string) => s.fieldErrors?.[k];

export function FormFeedback({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <Notice tone="danger" title={state.error}>
        {state.fieldErrors && <ul className="list-disc pl-5">{Object.entries(state.fieldErrors).map(([k, v]) => <li key={k}>{v}</li>)}</ul>}
      </Notice>
    );
  }
  if (state.ok) return <Notice tone="success">{state.ok}</Notice>;
  return null;
}

const ORG_TYPES = ["unknown", "company", "investor_firm", "government", "ngo", "university", "development_institution", "accelerator_operator", "media", "other"];
const INVESTOR_TYPES = ["unknown", "venture_capital", "angel", "angel_network", "corporate_vc", "family_office", "impact_fund", "development_finance", "government_fund", "accelerator_fund", "other"];

export interface OrganizationValues { id?: string; version?: number; name?: string; org_type?: string; website?: string | null; country_code?: string | null; description?: string | null }

export function OrganizationForm({ initialValues }: { initialValues?: OrganizationValues }) {
  const [state, action] = useActionState(saveOrganizationAction, initial);
  const i = initialValues ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" aria-label={i.id ? "Edit organization" : "New organization"}>
      {i.id && <><input type="hidden" name="id" value={i.id} /><input type="hidden" name="version" value={i.version} /></>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" defaultValue={val(state, "name", i.name)} error={err(state, "name")} maxLength={300} />
        <SelectField label="Type" name="orgType" defaultValue={val(state, "orgType", i.org_type ?? "unknown")} options={options(ORG_TYPES)} />
        <TextField label="Website" name="website" type="url" optional defaultValue={val(state, "website", i.website)} error={err(state, "website")} />
        <TextField label="Country code" name="countryCode" optional maxLength={2} defaultValue={val(state, "countryCode", i.country_code)} error={err(state, "countryCode")} hint="Two letters, e.g. ET, KE, US." />
      </div>
      <TextAreaField label="Description" name="description" optional defaultValue={val(state, "description", i.description)} />
      <FormFeedback state={state} />
      <div><SubmitButton>{i.id ? "Save changes" : "Create organization"}</SubmitButton></div>
    </form>
  );
}

export interface InvestorValues { id?: string; version?: number; name?: string; investor_type?: string; organization?: string | null; thesis?: string | null; website?: string | null; check_min?: string | null; check_max?: string | null; currency?: string | null }

export function InvestorForm({ initialValues }: { initialValues?: InvestorValues }) {
  const [state, action] = useActionState(saveInvestorAction, initial);
  const i = initialValues ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" aria-label={i.id ? "Edit investor" : "New investor"}>
      {i.id && <><input type="hidden" name="id" value={i.id} /><input type="hidden" name="version" value={i.version} /></>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Investor name" name="name" defaultValue={val(state, "name", i.name)} error={err(state, "name")} maxLength={300} />
        <SelectField label="Investor type" name="investorType" defaultValue={val(state, "investorType", i.investor_type ?? "unknown")} options={options(INVESTOR_TYPES)} />
        <TextField label="Organization" name="organizationName" optional defaultValue={val(state, "organizationName", i.organization)} hint="Links to the organization record (created if new); the investor stays a separate identity." />
        <TextField label="Website" name="website" type="url" optional defaultValue={val(state, "website", i.website)} error={err(state, "website")} />
        <TextField label="Smallest cheque" name="checkMin" optional inputMode="decimal" defaultValue={val(state, "checkMin", i.check_min)} error={err(state, "checkMin")} />
        <TextField label="Largest cheque" name="checkMax" optional inputMode="decimal" defaultValue={val(state, "checkMax", i.check_max)} error={err(state, "checkMax")} />
        <TextField label="Currency" name="currency" optional maxLength={3} defaultValue={val(state, "currency", i.currency)} error={err(state, "currency")} />
      </div>
      <TextAreaField label="Investment thesis" name="thesis" optional defaultValue={val(state, "thesis", i.thesis)} />
      <FormFeedback state={state} />
      <div><SubmitButton>{i.id ? "Save changes" : "Create investor"}</SubmitButton></div>
    </form>
  );
}

export function InvestorDetailForm({ investorId, detail }: { investorId: string; detail: "preference" | "contact" | "assessment" }) {
  const [state, action] = useActionState(addInvestorDetailAction, initial);
  const labelText = { preference: "Add preference", contact: "Add contact", assessment: "Record assessment" }[detail];
  return (
    <form action={action} className="flex flex-col gap-3" aria-label={labelText}>
      <input type="hidden" name="investorId" value={investorId} />
      <input type="hidden" name="detail" value={detail} />
      {detail === "preference" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Dimension" name="dimension" defaultValue={val(state, "dimension", "stage")} options={options(["stage", "sector", "geography", "instrument"])} />
          <TextField label="Value" name="code" defaultValue={val(state, "code")} error={err(state, "code")} hint="E.g. seed, fintech, ET, SAFE." />
          <SelectField label="Preference" name="preference" defaultValue={val(state, "preference", "preferred")} options={options(["preferred", "accepted", "excluded"])} />
        </div>
      )}
      {detail === "contact" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Channel" name="kind" defaultValue={val(state, "kind", "website")} options={options(["website", "pitch_form", "email", "linkedin", "phone", "other"])} />
          <TextField label="Public contact" name="value" defaultValue={val(state, "value")} error={err(state, "value")} hint="Public professional channels only." />
          <CheckboxField label="Official pitch channel" name="official" />
        </div>
      )}
      {detail === "assessment" && (
        <div className="grid gap-3">
          <SelectField label="Relevance to Adulis (manual)" name="relevance" defaultValue={val(state, "relevance", "unknown")} options={options(["unknown", "high", "medium", "low", "not_relevant"])} />
          <TextAreaField label="Rationale" name="rationale" optional defaultValue={val(state, "rationale")} />
        </div>
      )}
      <FormFeedback state={state} />
      <SubmitButton variant="secondary">{labelText}</SubmitButton>
    </form>
  );
}

export function EvidenceForm({ target, targetId, returnPath }: { target: "organization" | "investor" | "startup" | "report" | "transaction"; targetId: string; returnPath: string }) {
  const [state, action] = useActionState(attachEvidenceAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Attach a source">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="returnPath" value={returnPath} />
      <TextField label="Source title" name="title" defaultValue={val(state, "title")} error={err(state, "title")} />
      <TextField label="Link" name="url" type="url" optional defaultValue={val(state, "url")} error={err(state, "url")} />
      <TextAreaField label="Or pasted text" name="text" optional defaultValue={val(state, "text")} />
      <TextField label="Supporting excerpt" name="excerpt" optional defaultValue={val(state, "excerpt")} />
      <FormFeedback state={state} />
      <SubmitButton variant="secondary">Attach source</SubmitButton>
    </form>
  );
}

const OPERATING = ["unknown", "active", "inactive", "acquired", "shut_down"];
const STAGES = ["unknown", "idea", "pre_seed", "seed", "series_a", "series_b", "series_c_plus", "growth", "public", "not_applicable"];
const RELEVANCE = ["unknown", "high", "medium", "low", "not_relevant"];
const PRECISION = [{ value: "unknown", label: "Date unknown" }, { value: "year", label: "Year only" }, { value: "month", label: "Month only" }, { value: "date", label: "Exact date" }];

export interface StartupValues { id?: string; version?: number; name?: string; website?: string | null; founded_year?: number | null; country_code?: string | null; sector?: string | null; description?: string | null; business_model?: string | null; operating_status?: string; funding_stage?: string; relevance?: string }

export function StartupForm({ initialValues }: { initialValues?: StartupValues }) {
  const [state, action] = useActionState(saveStartupAction, initial);
  const i = initialValues ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" aria-label={i.id ? "Edit startup" : "New startup"}>
      {i.id && <><input type="hidden" name="id" value={i.id} /><input type="hidden" name="version" value={i.version} /></>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Company name" name="name" defaultValue={val(state, "name", i.name)} error={err(state, "name")} maxLength={300} />
        <TextField label="Website" name="website" type="url" optional defaultValue={val(state, "website", i.website)} error={err(state, "website")} />
        <TextField label="Founded (year)" name="foundedYear" optional inputMode="numeric" defaultValue={val(state, "foundedYear", i.founded_year?.toString())} error={err(state, "foundedYear")} />
        <TextField label="Country code" name="countryCode" optional maxLength={2} defaultValue={val(state, "countryCode", i.country_code)} error={err(state, "countryCode")} hint="Two letters, e.g. ET, KE, NG." />
        <TextField label="Industry / sector" name="sector" optional defaultValue={val(state, "sector", i.sector)} error={err(state, "sector")} />
        <SelectField label="Operating status" name="operatingStatus" defaultValue={val(state, "operatingStatus", i.operating_status ?? "unknown")} options={options(OPERATING)} />
        <SelectField label="Funding stage" name="fundingStage" defaultValue={val(state, "fundingStage", i.funding_stage ?? "unknown")} options={options(STAGES)} />
        <SelectField label="Relevance to Adulis (manual)" name="relevance" defaultValue={val(state, "relevance", i.relevance ?? "unknown")} options={options(RELEVANCE)} />
      </div>
      <TextAreaField label="Description" name="description" optional defaultValue={val(state, "description", i.description)} />
      <TextAreaField label="Business model" name="businessModel" optional defaultValue={val(state, "businessModel", i.business_model)} />
      <FormFeedback state={state} />
      <div><SubmitButton>{i.id ? "Save changes" : "Create startup"}</SubmitButton></div>
    </form>
  );
}

type Option = { id: string; label: string };
const DETAIL_TITLES = { event: "Add event", participation: "Add programme participation", transaction: "Add funding event", participant: "Link investor" } as const;

export function StartupDetailForm({ startupId, detail, cycles = [], investors = [], transactionId }: { startupId: string; detail: keyof typeof DETAIL_TITLES; cycles?: Option[]; investors?: Option[]; transactionId?: string }) {
  const [state, action] = useActionState(addStartupDetailAction, initial);
  const title = DETAIL_TITLES[detail];
  return (
    <form action={action} className="flex flex-col gap-3" aria-label={title}>
      <input type="hidden" name="startupId" value={startupId} />
      <input type="hidden" name="detail" value={detail} />
      {transactionId && <input type="hidden" name="transactionId" value={transactionId} />}
      {detail === "event" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Event" name="eventKind" defaultValue={val(state, "eventKind", "expansion")} options={options(["founded", "launch", "expansion", "acquisition", "pivot", "award", "accelerator", "inactive", "shutdown", "other"])} />
          <TextField label="Date" name="date" type="date" optional defaultValue={val(state, "date")} error={err(state, "date")} />
          <SelectField label="Date precision" name="precision" defaultValue={val(state, "precision", "unknown")} options={PRECISION} />
          <div className="sm:col-span-3"><TextField label="Description" name="description" optional defaultValue={val(state, "description")} /></div>
        </div>
      )}
      {detail === "participation" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Programme cycle" name="cycleId" defaultValue={val(state, "cycleId", cycles[0]?.id ?? "")} options={cycles.map((c) => ({ value: c.id, label: c.label }))} error={err(state, "cycleId")} />
          <SelectField label="Outcome" name="outcome" defaultValue={val(state, "outcome", "participant")} options={options(["participant", "applicant", "finalist", "winner", "awardee", "alumni", "unknown"])} />
        </div>
      )}
      {detail === "transaction" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Funding type" name="kind" defaultValue={val(state, "kind", "unknown")} options={options(["unknown", "equity", "grant", "debt", "convertible", "prize", "other"])} />
          <SelectField label="Round stage" name="stage" defaultValue={val(state, "stage", "unknown")} options={options(STAGES)} />
          <SelectField label="Status" name="status" defaultValue={val(state, "status", "unknown")} options={options(["unknown", "announced", "closed", "reported", "cancelled"])} />
          <TextField label="Amount (if disclosed)" name="amount" optional inputMode="decimal" defaultValue={val(state, "amount")} error={err(state, "amount")} />
          <TextField label="Currency" name="currency" optional maxLength={3} defaultValue={val(state, "currency")} error={err(state, "currency")} />
          <SelectField label="Amount basis" name="amountBasis" defaultValue={val(state, "amountBasis", "unknown")} options={options(["unknown", "standalone", "incremental", "cumulative", "target"])} />
          <TextField label="Announced" name="date" type="date" optional defaultValue={val(state, "date")} error={err(state, "date")} />
          <SelectField label="Date precision" name="precision" defaultValue={val(state, "precision", "unknown")} options={PRECISION} />
          <SelectField label="Linked programme" name="cycleId" optional defaultValue={val(state, "cycleId", "")} options={[{ value: "", label: "None" }, ...cycles.map((c) => ({ value: c.id, label: c.label }))]} />
          <div className="sm:col-span-3"><TextField label="Description" name="description" optional defaultValue={val(state, "description")} /></div>
        </div>
      )}
      {detail === "participant" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField label="Investor" name="investorId" defaultValue={val(state, "investorId", investors[0]?.id ?? "")} options={investors.map((x) => ({ value: x.id, label: x.label }))} error={err(state, "investorId")} />
          <SelectField label="Role" name="role" defaultValue={val(state, "role", "participant")} options={options(["participant", "lead", "unknown"])} />
          <TextField label="Disclosed amount" name="disclosedAmount" optional inputMode="decimal" defaultValue={val(state, "disclosedAmount")} error={err(state, "disclosedAmount")} />
        </div>
      )}
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">{title}</SubmitButton></div>
    </form>
  );
}

export interface ReportValues { id?: string; version?: number; title?: string; publisher?: string | null; published_on?: string | null; period_start?: string | null; period_end?: string | null; methodology?: string | null; url?: string | null }

export function ReportForm({ initialValues }: { initialValues?: ReportValues }) {
  const [state, action] = useActionState(saveReportAction, initial);
  const i = initialValues ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" aria-label={i.id ? "Edit funding report" : "New funding report"}>
      {i.id && <><input type="hidden" name="id" value={i.id} /><input type="hidden" name="version" value={i.version} /></>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Report title" name="title" defaultValue={val(state, "title", i.title)} error={err(state, "title")} maxLength={300} />
        <TextField label="Publisher" name="publisherName" optional defaultValue={val(state, "publisherName", i.publisher)} error={err(state, "publisherName")} />
        <TextField label="Published on" name="publishedOn" type="date" optional defaultValue={val(state, "publishedOn", i.published_on)} error={err(state, "publishedOn")} />
        <TextField label="Link" name="url" type="url" optional defaultValue={val(state, "url", i.url)} error={err(state, "url")} />
        <TextField label="Period start" name="periodStart" type="date" optional defaultValue={val(state, "periodStart", i.period_start)} error={err(state, "periodStart")} />
        <TextField label="Period end" name="periodEnd" type="date" optional defaultValue={val(state, "periodEnd", i.period_end)} error={err(state, "periodEnd")} />
      </div>
      <TextAreaField label="Methodology and provenance" name="methodology" optional defaultValue={val(state, "methodology", i.methodology)} />
      <FormFeedback state={state} />
      <div><SubmitButton>{i.id ? "Save changes" : "Create report"}</SubmitButton></div>
    </form>
  );
}

export function StatisticForm({ reportId }: { reportId: string }) {
  const [state, action] = useActionState(addStatisticAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Add published statistic">
      <input type="hidden" name="reportId" value={reportId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Metric (as published)" name="metric" defaultValue={val(state, "metric")} error={err(state, "metric")} maxLength={200} />
        <TextField label="Value (as published)" name="value" optional inputMode="decimal" defaultValue={val(state, "value")} error={err(state, "value")} hint="Leave empty if the report gives no figure." />
        <TextField label="Unit" name="unit" defaultValue={val(state, "unit")} error={err(state, "unit")} hint="E.g. USD, deals, percent." maxLength={40} />
        <TextField label="Currency" name="currency" optional maxLength={3} defaultValue={val(state, "currency")} error={err(state, "currency")} />
        <TextField label="Statistic period start" name="periodStart" type="date" optional defaultValue={val(state, "periodStart")} error={err(state, "periodStart")} />
        <TextField label="Statistic period end" name="periodEnd" type="date" optional defaultValue={val(state, "periodEnd")} error={err(state, "periodEnd")} />
      </div>
      <TextField label="Scope (geography, sector)" name="scope" optional defaultValue={val(state, "scope")} error={err(state, "scope")} />
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Add statistic</SubmitButton></div>
    </form>
  );
}
