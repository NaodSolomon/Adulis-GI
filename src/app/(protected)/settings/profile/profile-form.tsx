"use client";
import { useActionState } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { options } from "@/lib/labels";
import { FormFeedback } from "../../directory-forms";
import { saveProfileAction } from "./actions";

const REGISTRATION = ["unknown", "registered", "in_progress", "not_started"];
const STAGES = ["unknown", "idea", "pre_seed", "seed", "series_a", "series_b", "series_c_plus", "growth", "public", "not_applicable"];

export interface ProfileValues { basedOn: number; legal_name: string | null; registration_status: string; incorporation_country: string | null; funding_stage: string; sectors: string[]; description: string | null }

export function ProfileForm({ initialValues: i }: { initialValues: ProfileValues }) {
  const [state, action] = useActionState(saveProfileAction, {} as ActionState);
  const val = (k: string, fallback: string | null | undefined) => state.values?.[k] ?? fallback ?? "";
  return (
    <form action={action} className="flex flex-col gap-4" aria-label="Company profile">
      <input type="hidden" name="basedOn" value={i.basedOn} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Legal name" name="legalName" optional defaultValue={val("legalName", i.legal_name)} error={state.fieldErrors?.legalName} maxLength={300} />
        <SelectField label="Registration status" name="registrationStatus" defaultValue={val("registrationStatus", i.registration_status)} options={options(REGISTRATION)} />
        <TextField label="Country of incorporation" name="incorporationCountry" optional maxLength={2} defaultValue={val("incorporationCountry", i.incorporation_country)} error={state.fieldErrors?.incorporationCountry} hint="Two letters, e.g. ET." />
        <SelectField label="Funding stage" name="fundingStage" defaultValue={val("fundingStage", i.funding_stage)} options={options(STAGES)} />
      </div>
      <TextField label="Sectors" name="sectors" optional defaultValue={val("sectors", i.sectors.join(", "))} error={state.fieldErrors?.sectors} hint="Comma-separated, e.g. social commerce, logistics." />
      <TextAreaField label="Description" name="description" optional defaultValue={val("description", i.description)} />
      <FormFeedback state={state} />
      <div><SubmitButton>Save new version</SubmitButton></div>
    </form>
  );
}
