"use client";
import { useActionState } from "react";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { SubmitButton } from "@/components/ui/submit-button";
import { options } from "@/lib/labels";
import {
  addChildAction, addCycleAction, assessOpportunityAction, createOpportunityAction, quickCaptureAction, updateOpportunityAction, type ActionState,
} from "./actions";

const initial: ActionState = {};

export interface Category {
  code: string;
  name: string;
}

function Feedback({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <Notice tone="danger" title={state.error}>
        {state.fieldErrors && (
          <ul className="list-disc pl-5">
            {Object.entries(state.fieldErrors).map(([k, v]) => (
              <li key={k}>{v}</li>
            ))}
          </ul>
        )}
      </Notice>
    );
  }
  if (state.ok) return <Notice tone="success">{state.ok}</Notice>;
  return null;
}

const v = (state: ActionState, key: string, fallback = "") => state.values?.[key] ?? fallback;
const err = (state: ActionState, key: string) => state.fieldErrors?.[key];

export function QuickCaptureForm({ categories }: { categories: Category[] }) {
  const [state, action] = useActionState(quickCaptureAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4" aria-label="Quick capture">
      <TextField label="Title" name="title" defaultValue={v(state, "title")} error={err(state, "title")} maxLength={300} />
      <TextField label="Source link" name="sourceUrl" type="url" optional defaultValue={v(state, "sourceUrl")} error={err(state, "sourceUrl")} hint="A link or pasted text is required." />
      <TextAreaField label="Or paste source text" name="sourceText" optional defaultValue={v(state, "sourceText")} error={err(state, "sourceText")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Category" name="categoryCode" optional defaultValue={v(state, "categoryCode")} options={[{ value: "", label: "Not set" }, ...categories.map((c) => ({ value: c.code, label: c.name }))]} />
        <TextField label="Deadline (date)" name="deadline" type="date" optional defaultValue={v(state, "deadline")} error={err(state, "deadline")} hint="Leave empty if unknown." />
      </div>
      <Feedback state={state} />
      <SubmitButton>Capture</SubmitButton>
    </form>
  );
}

const STATUS = ["unknown", "upcoming", "open", "rolling", "closed", "cancelled"];
const VERIFICATION = ["unverified", "partially_verified", "verified", "disputed"];
const PRIORITY = ["none", "low", "medium", "high"];
const ELIGIBILITY = ["unknown", "eligible", "conditionally_eligible", "future_eligible", "ineligible"];
const ATTENDANCE = ["unknown", "remote", "in_person", "hybrid"];
const RELOCATION = ["unknown", "not_required", "optional", "required"];
const RECURRENCE = ["unknown", "one_time", "recurring", "rolling"];

export interface OpportunityValues {
  cycleId?: string;
  cycleVersion?: number;
  masterVersion?: number;
  name?: string;
  organizerName?: string | null;
  officialUrl?: string | null;
  description?: string | null;
  recurrence?: string;
  cycleLabel?: string;
  status?: string;
  verification?: string;
  priority?: string;
  eligibility?: string;
  attendance?: string;
  relocation?: string;
  applicationUrl?: string | null;
  summary?: string | null;
  eligibilityNotes?: string | null;
  participationRequirements?: string | null;
  needsResearch?: boolean;
  categories?: string[];
  primaryCategory?: string | null;
}

export function OpportunityForm({ categories, initialValues, mode }: { categories: Category[]; initialValues?: OpportunityValues; mode: "create" | "edit" }) {
  const [state, action] = useActionState(mode === "create" ? createOpportunityAction : updateOpportunityAction, initial);
  const init = initialValues ?? {};
  const val = (key: keyof OpportunityValues, fallback = "") => v(state, key, (init[key] as string | null | undefined) ?? fallback);
  // After a failed submit, keep the categories that were ticked (sent back as a comma list).
  const selected = new Set(state.values?.categories !== undefined ? state.values.categories.split(",").filter(Boolean) : (init.categories ?? []));
  return (
    <form action={action} className="flex flex-col gap-6" aria-label={mode === "create" ? "New opportunity" : "Edit opportunity"}>
      {mode === "edit" && (
        <>
          <input type="hidden" name="cycleId" value={init.cycleId} />
          <input type="hidden" name="cycleVersion" value={init.cycleVersion} />
          <input type="hidden" name="masterVersion" value={init.masterVersion} />
        </>
      )}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-base font-semibold text-fg">Programme</legend>
        <TextField label="Programme name" name="name" defaultValue={val("name")} error={err(state, "name")} maxLength={300} />
        <TextField label="Organiser" name="organizerName" optional defaultValue={val("organizerName")} error={err(state, "organizerName")} />
        <TextField label="Official website" name="officialUrl" type="url" optional defaultValue={val("officialUrl")} error={err(state, "officialUrl")} />
        <SelectField label="Recurrence" name="recurrence" defaultValue={val("recurrence", "unknown")} options={options(RECURRENCE)} />
        <div className="sm:col-span-2">
          <TextAreaField label="Programme description" name="description" optional defaultValue={val("description")} error={err(state, "description")} />
        </div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-base font-semibold text-fg">This cycle</legend>
        <TextField label="Cycle label" name="cycleLabel" defaultValue={val("cycleLabel", mode === "create" ? "Current cycle" : "")} error={err(state, "cycleLabel")} hint="For example: 2027 cohort. A new application period becomes a new cycle." />
        <SelectField label="Status" name="status" defaultValue={val("status", "unknown")} options={options(STATUS)} />
        <SelectField label="Verification" name="verification" defaultValue={val("verification", "unverified")} options={options(VERIFICATION)} />
        <SelectField label="Priority" name="priority" defaultValue={val("priority", "none")} options={options(PRIORITY)} />
        <SelectField label="Adulis eligibility (manual)" name="eligibility" defaultValue={val("eligibility", "unknown")} options={options(ELIGIBILITY)} />
        <SelectField label="Attendance" name="attendance" defaultValue={val("attendance", "unknown")} options={options(ATTENDANCE)} />
        <SelectField label="Relocation" name="relocation" defaultValue={val("relocation", "unknown")} options={options(RELOCATION)} />
        <TextField label="Application link" name="applicationUrl" type="url" optional defaultValue={val("applicationUrl")} error={err(state, "applicationUrl")} />
        <div className="sm:col-span-2 flex flex-col gap-4">
          <TextAreaField label="Summary" name="summary" optional defaultValue={val("summary")} />
          <TextAreaField label="Eligibility notes" name="eligibilityNotes" optional defaultValue={val("eligibilityNotes")} />
          <TextAreaField label="Participation requirements" name="participationRequirements" optional defaultValue={val("participationRequirements")} />
        </div>
        {mode === "edit" && <CheckboxField label="Needs further research" name="needsResearch" defaultChecked={init.needsResearch ?? true} hint="Clear once the key facts are confirmed." />}
        {mode === "create" && <TextField label="Source link" name="sourceUrl" type="url" optional defaultValue={v(state, "sourceUrl")} error={err(state, "sourceUrl")} />}
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-base font-semibold text-fg">Categories</legend>
        <p className="text-sm text-fg-muted">Choose every category that applies. The record stays a single opportunity.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <CheckboxField key={c.code} label={c.name} name="categories" value={c.code} defaultChecked={selected.has(c.code)} />
          ))}
        </div>
        <SelectField label="Primary category" name="primaryCategory" optional defaultValue={val("primaryCategory")} options={[{ value: "", label: "Not set" }, ...categories.map((c) => ({ value: c.code, label: c.name }))]} />
      </fieldset>
      <Feedback state={state} />
      <div>
        <SubmitButton>{mode === "create" ? "Create opportunity" : "Save changes"}</SubmitButton>
      </div>
    </form>
  );
}

export function AddCycleForm({ masterId }: { masterId: string }) {
  const [state, action] = useActionState(addCycleAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Add a new cycle">
      <input type="hidden" name="masterId" value={masterId} />
      <TextField label="New cycle label" name="cycleLabel" defaultValue={v(state, "cycleLabel")} error={err(state, "cycleLabel")} hint="Earlier cycles keep their own dates and history." />
      <SelectField label="Status" name="status" defaultValue="unknown" options={options(STATUS)} />
      <Feedback state={state} />
      <SubmitButton variant="secondary">Add cycle</SubmitButton>
    </form>
  );
}

const BENEFIT_KINDS = ["grant", "equity_investment", "loan", "prize", "in_kind", "services", "technology_credits", "other"];
const AMOUNT_KINDS = ["unknown", "exact", "range", "up_to", "pool"];
const MECHANISMS = ["unknown", "none", "equity", "safe", "convertible_note", "loan", "revenue_share", "grant", "other"];
const DIMENSIONS = ["stage", "geography", "sector", "founder", "legal", "revenue", "team", "product", "other"];
const GEO_DIMENSIONS = ["applicant", "incorporation", "residence", "operating", "program_location"];
const EVENT_KINDS = ["deadline", "opening", "internal_deadline", "interview", "pitch", "result", "program_start", "program_end", "other"];

/** One form per child-record type; all post to addChildAction with a `kind`. */
export function ChildForm({ cycleId, kind }: { cycleId: string; kind: "benefit" | "term" | "eligibility" | "geography" | "event" | "source" }) {
  const [state, action] = useActionState(addChildAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label={`Add ${kind}`}>
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="kind" value={kind} />
      {kind === "benefit" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Benefit type" name="benefitKind" defaultValue={v(state, "benefitKind", "grant")} options={options(BENEFIT_KINDS)} />
          <SelectField label="Amount is" name="amountKind" defaultValue={v(state, "amountKind", "unknown")} options={options(AMOUNT_KINDS)} />
          <TextField label="Minimum / exact amount" name="amountMin" optional inputMode="decimal" defaultValue={v(state, "amountMin")} error={err(state, "amountMin")} />
          <TextField label="Maximum amount" name="amountMax" optional inputMode="decimal" defaultValue={v(state, "amountMax")} error={err(state, "amountMax")} />
          <TextField label="Currency" name="currency" optional maxLength={3} defaultValue={v(state, "currency")} error={err(state, "currency")} hint="As published, e.g. USD, EUR, ETB." />
          <TextField label="Description" name="description" optional defaultValue={v(state, "description")} />
        </div>
      )}
      {kind === "term" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Mechanism" name="mechanism" defaultValue={v(state, "mechanism", "unknown")} options={options(MECHANISMS)} />
          <TextField label="Currency" name="currency" optional maxLength={3} defaultValue={v(state, "currency")} error={err(state, "currency")} />
          <TextField label="Equity from (%)" name="equityMinPct" optional inputMode="decimal" defaultValue={v(state, "equityMinPct")} error={err(state, "equityMinPct")} />
          <TextField label="Equity to (%)" name="equityMaxPct" optional inputMode="decimal" defaultValue={v(state, "equityMaxPct")} error={err(state, "equityMaxPct")} />
          <TextField label="Interest (%)" name="interestPct" optional inputMode="decimal" defaultValue={v(state, "interestPct")} error={err(state, "interestPct")} />
          <TextField label="Conditions" name="conditions" optional defaultValue={v(state, "conditions")} />
        </div>
      )}
      {kind === "eligibility" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Area" name="dimension" defaultValue={v(state, "dimension", "other")} options={options(DIMENSIONS)} />
          <SelectField label="Mandatory?" name="mandatory" defaultValue={v(state, "mandatory", "")} options={[{ value: "", label: "Unknown" }, { value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
          <div className="sm:col-span-2">
            <TextField label="Requirement" name="description" defaultValue={v(state, "description")} error={err(state, "description")} />
          </div>
        </div>
      )}
      {kind === "geography" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Applies to" name="dimension" defaultValue={v(state, "dimension", "applicant")} options={options(GEO_DIMENSIONS)} />
          <SelectField label="Rule" name="include" defaultValue={v(state, "include", "include")} options={[{ value: "include", label: "Included" }, { value: "exclude", label: "Excluded" }]} />
          <TextField label="Country code" name="countryCode" optional maxLength={2} defaultValue={v(state, "countryCode")} error={err(state, "countryCode")} hint="Two letters, e.g. ET." />
          <TextField label="Or region" name="region" optional defaultValue={v(state, "region")} hint="For example: Africa, East Africa." />
        </div>
      )}
      {kind === "event" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Event type" name="eventKind" defaultValue={v(state, "eventKind", "deadline")} options={options(EVENT_KINDS)} />
          <TextField label="Title" name="title" defaultValue={v(state, "title", "Application deadline")} error={err(state, "title")} />
          <TextField label="Date" name="date" type="date" defaultValue={v(state, "date")} error={err(state, "date")} />
          <TextField label="Time (only if published)" name="time" type="time" optional defaultValue={v(state, "time")} error={err(state, "time")} />
          <TextField label="Organiser timezone" name="timezone" optional defaultValue={v(state, "timezone")} error={err(state, "timezone")} hint="IANA name, e.g. Africa/Addis_Ababa, Europe/London. Required with a time." />
          <TextField label="Note" name="note" optional defaultValue={v(state, "note")} />
        </div>
      )}
      {kind === "source" && (
        <div className="grid gap-3">
          <TextField label="Source title" name="title" defaultValue={v(state, "title")} error={err(state, "title")} />
          <TextField label="Link" name="url" type="url" optional defaultValue={v(state, "url")} error={err(state, "url")} />
          <TextAreaField label="Or pasted text" name="text" optional defaultValue={v(state, "text")} />
          <TextField label="Supporting excerpt" name="excerpt" optional defaultValue={v(state, "excerpt")} />
        </div>
      )}
      <Feedback state={state} />
      <SubmitButton variant="secondary">Add</SubmitButton>
    </form>
  );
}

const STAGE_TARGETS = ["idea", "pre_seed", "seed", "series_a", "series_b", "series_c_plus", "growth"];

/** Manual assessment: priority (relevance to Adulis), eligibility, verification and targeted stages. No automated score. */
export function AssessmentForm({ cycle }: { cycle: { id: string; version: number; priority: string; eligibility: string; verification: string; needs_research: boolean; eligible_stages: string[] } }) {
  const [state, action] = useActionState(assessOpportunityAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Assessment">
      <input type="hidden" name="cycleId" value={cycle.id} />
      <input type="hidden" name="version" value={cycle.version} />
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField label="Priority for Adulis" name="priority" defaultValue={cycle.priority} options={options(PRIORITY)} />
        <SelectField label="Eligibility" name="eligibility" defaultValue={cycle.eligibility} options={options(ELIGIBILITY)} />
        <SelectField label="Verification" name="verification" defaultValue={cycle.verification} options={options(VERIFICATION)} />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-fg">Startup stages this cycle targets</legend>
        <p className="text-xs text-fg-muted">Leave all unchecked if the call doesn&apos;t say.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STAGE_TARGETS.map((s) => <CheckboxField key={s} label={options([s])[0]!.label} name="eligibleStages" value={s} defaultChecked={cycle.eligible_stages.includes(s)} />)}
        </div>
      </fieldset>
      <CheckboxField label="Needs further research" name="needsResearch" defaultChecked={cycle.needs_research} />
      <Feedback state={state} />
      <div><SubmitButton variant="secondary">Save assessment</SubmitButton></div>
    </form>
  );
}
