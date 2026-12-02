"use client";
// Thin adapters so authentication forms use the shared design system components.
import { TextField } from "@/components/ui/field";
import { Notice as BaseNotice } from "@/components/ui/feedback";

export { SubmitButton } from "@/components/ui/submit-button";

export function Field({ required = true, ...rest }: { label: string; name: string; type?: string; autoComplete?: string; inputMode?: "numeric"; pattern?: string; maxLength?: number; required?: boolean; defaultValue?: string }) {
  return <TextField optional={!required} {...rest} />;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: React.ReactNode }) {
  return <BaseNotice tone={tone === "error" ? "danger" : tone}>{children}</BaseNotice>;
}
