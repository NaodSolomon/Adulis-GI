"use client";
import { useRef } from "react";
import { buttonClass, type ButtonVariant } from "./button";

/**
 * Confirmation dialog on the native <dialog> element: modal focus containment, Escape to close and focus
 * return to the trigger come from the platform. The confirm button submits `action` (a Server Action).
 */
export function ConfirmDialog({ triggerLabel, title, description, confirmLabel, action, tone = "primary", hiddenFields }: {
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel: string;
  action: (formData: FormData) => void | Promise<void>;
  tone?: ButtonVariant;
  hiddenFields?: Record<string, string>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `${title.replace(/\W+/g, "-").toLowerCase()}-title`;
  return (
    <>
      <button type="button" className={buttonClass(tone === "danger" ? "danger" : "secondary")} onClick={() => ref.current?.showModal()}>
        {triggerLabel}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-0 text-fg backdrop:bg-black/50"
      >
        <form action={action} className="flex flex-col gap-4 p-5">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-fg-muted">{description}</p>
          {hiddenFields && Object.entries(hiddenFields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={() => ref.current?.close()}>
              Cancel
            </button>
            <button type="submit" className={buttonClass(tone)}>
              {confirmLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
