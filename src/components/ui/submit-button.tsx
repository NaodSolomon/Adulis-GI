"use client";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonVariant } from "./button";

export function SubmitButton({ children, variant = "primary", pendingLabel = "Please wait…" }: { children: React.ReactNode; variant?: ButtonVariant; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={buttonClass(variant, "lg")}>
      {pending ? pendingLabel : children}
    </button>
  );
}
