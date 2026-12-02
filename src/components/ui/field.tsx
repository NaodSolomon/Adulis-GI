"use client";
import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

const control =
  "w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg " +
  "placeholder:text-fg-muted focus:border-focus aria-[invalid=true]:border-danger";

interface FieldChrome {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
}

function Chrome({ id, label, hint, error, optional, children }: FieldChrome & { id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
        {optional && <span className="ml-1 font-normal text-fg-muted">(optional)</span>}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-fg-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
}

export function TextField({ label, hint, error, optional, ...input }: FieldChrome & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Chrome id={id} label={label} hint={hint} error={error} optional={optional}>
      <input id={id} required={!optional} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} className={control} {...input} />
    </Chrome>
  );
}

export function TextAreaField({ label, hint, error, optional, ...input }: FieldChrome & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Chrome id={id} label={label} hint={hint} error={error} optional={optional}>
      <textarea id={id} required={!optional} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} className={`${control} min-h-24`} {...input} />
    </Chrome>
  );
}

export function SelectField({ label, hint, error, optional, options, ...input }: FieldChrome & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Chrome id={id} label={label} hint={hint} error={error} optional={optional}>
      <select id={id} required={!optional} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} className={control} {...input}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Chrome>
  );
}

export function CheckboxField({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="flex items-start gap-2">
      <input id={id} type="checkbox" aria-describedby={hint ? `${id}-hint` : undefined} className="mt-1 h-4 w-4 accent-[var(--accent)]" {...input} />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-fg">{label}</label>
        {hint && <p id={`${id}-hint`} className="text-xs text-fg-muted">{hint}</p>}
      </div>
    </div>
  );
}
