"use client";
import { useActionState } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { label } from "@/lib/labels";
import { FormFeedback } from "../directory-forms";
import { changeStatusAction, createApplicationAction, recordSubmissionAction, updateApplicationAction } from "./actions";

const initial: ActionState = {};
type Founder = { id: string; email: string };
const founderOptions = (founders: Founder[]) => [{ value: "", label: "Unassigned" }, ...founders.map((f) => ({ value: f.id, label: f.email }))];

export function StartApplicationForm({ cycleId, founders }: { cycleId: string; founders: Founder[] }) {
  const [state, action] = useActionState(createApplicationAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Track an application">
      <input type="hidden" name="cycleId" value={cycleId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Assigned founder" name="assigneeId" optional defaultValue={state.values?.assigneeId ?? ""} options={founderOptions(founders)} />
        <TextField label="Internal deadline" name="internalDeadline" type="date" optional defaultValue={state.values?.internalDeadline ?? ""} error={state.fieldErrors?.internalDeadline} hint="Your own target date; never shown as the official deadline." />
      </div>
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Start tracking (shortlisted)</SubmitButton></div>
    </form>
  );
}

export function ApplicationDetailsForm({ app, founders }: { app: { id: string; version: number; assignee_id: string | null; internal_deadline: string | null; notes: string | null }; founders: Founder[] }) {
  const [state, action] = useActionState(updateApplicationAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Application details">
      <input type="hidden" name="id" value={app.id} />
      <input type="hidden" name="version" value={app.version} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Assigned founder" name="assigneeId" optional defaultValue={state.values?.assigneeId ?? app.assignee_id ?? ""} options={founderOptions(founders)} error={state.fieldErrors?.assigneeId} />
        <TextField label="Internal deadline" name="internalDeadline" type="date" optional defaultValue={state.values?.internalDeadline ?? app.internal_deadline ?? ""} error={state.fieldErrors?.internalDeadline} />
      </div>
      <TextAreaField label="Working notes (visible to all founders)" name="notes" optional defaultValue={state.values?.notes ?? app.notes ?? ""} />
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Save details</SubmitButton></div>
    </form>
  );
}

export function StatusForm({ app, allowed }: { app: { id: string; version: number }; allowed: string[] }) {
  const [state, action] = useActionState(changeStatusAction, initial);
  if (allowed.length === 0) return <p className="text-sm text-fg-muted">This application is closed; its history is kept.</p>;
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Change status">
      <input type="hidden" name="id" value={app.id} />
      <input type="hidden" name="version" value={app.version} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="New status" name="status" defaultValue={state.values?.status ?? allowed[0]} options={allowed.map((s) => ({ value: s, label: label(s) }))} error={state.fieldErrors?.status} />
        <TextField label="Reason" name="reason" optional defaultValue={state.values?.reason ?? ""} />
      </div>
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Change status</SubmitButton></div>
    </form>
  );
}

export function SubmissionForm({ app }: { app: { id: string; version: number } }) {
  const [state, action] = useActionState(recordSubmissionAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Record submission">
      <input type="hidden" name="id" value={app.id} />
      <input type="hidden" name="version" value={app.version} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Submitted on" name="submittedOn" type="date" defaultValue={state.values?.submittedOn ?? ""} error={state.fieldErrors?.submittedOn} />
        <TextField label="Confirmation reference" name="reference" optional defaultValue={state.values?.reference ?? ""} />
      </div>
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Record submission</SubmitButton></div>
    </form>
  );
}
