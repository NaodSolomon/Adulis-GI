"use client";
import { useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const saved = window.localStorage.getItem("agi-theme");
    if (saved === "light" || saved === "dark") queueMicrotask(() => setTheme(saved));
  }, []);

  const choose = (next: Theme) => {
    setTheme(next);
    if (next === "system") window.localStorage.removeItem("agi-theme");
    else window.localStorage.setItem("agi-theme", next);
    apply(next);
  };

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Theme</legend>
      <div className="flex gap-1" role="radiogroup" aria-label="Theme">
        {(["light", "dark", "system"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={theme === t}
            onClick={() => choose(t)}
            className={`min-h-9 flex-1 rounded-[var(--radius-control)] border px-2 text-xs capitalize ${theme === t ? "border-accent bg-accent-soft font-semibold text-fg" : "border-line text-fg hover:bg-surface-muted"}`}
          >
            {t}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
