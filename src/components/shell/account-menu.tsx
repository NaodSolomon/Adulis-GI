"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { buttonClass } from "@/components/ui/button";
import { ThemeToggle } from "./theme-toggle";

/** Disclosure menu: Escape and outside clicks close it; focus returns to the trigger. */
export function AccountMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const initial = email.charAt(0).toUpperCase();
  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-2 text-sm text-fg hover:bg-surface-muted"
        data-testid="account-menu-trigger"
      >
        <span aria-hidden="true" className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-fg">{initial}</span>
        <span className="sr-only">Account menu for </span>
        <span className="hidden max-w-48 truncate sm:inline">{email}</span>
      </button>
      {open && (
        <div id="account-menu" className="absolute right-0 z-20 mt-2 flex w-72 flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-lg">
          <div>
            <p className="text-xs text-fg-muted">Signed in as</p>
            <p className="truncate text-sm font-medium text-fg">{email}</p>
          </div>
          <Link href="/settings/account" className="text-sm text-fg underline-offset-2 hover:underline" onClick={() => setOpen(false)}>
            Account and security
          </Link>
          <ThemeToggle />
          <form action={signOutAction}>
            <button type="submit" className={buttonClass("secondary", "md", "w-full")}>Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
