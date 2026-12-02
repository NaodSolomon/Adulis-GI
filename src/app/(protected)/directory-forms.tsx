"use client";
import { useActionState } from "react";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { options } from "@/lib/labels";
import { addInvestorDetailAction, attachEvidenceAction, saveInvestorAction, saveOrganizationAction } from "./directory-actions";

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
