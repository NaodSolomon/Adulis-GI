// Status, notices and page states. Colour is always paired with text (never colour alone).
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  neutral: "border-line bg-surface-muted text-fg",
  info: "border-info bg-info-soft text-info",
  success: "border-success bg-success-soft text-success",
  warning: "border-warning bg-warning-soft text-warning",
  danger: "border-danger bg-danger-soft text-danger",
};

export function StatusBadge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${toneClass[tone]}`}>{children}</span>;
}

export function Notice({ tone = "info", title, children }: { tone?: Tone; title?: string; children: React.ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-[var(--radius-control)] border px-3 py-2 text-sm ${toneClass[tone]}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div className="text-fg">{children}</div>
    </div>
  );
}

function StateFrame({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-line bg-surface p-6">
      <h2 className="text-base font-semibold text-fg">{title}</h2>
      {children && <div className="max-w-prose text-sm text-fg-muted">{children}</div>}
      {action}
    </div>
  );
}

export function EmptyState(props: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return <StateFrame {...props} />;
}

export function UnavailableState({ title = "Not available yet", children }: { title?: string; children?: React.ReactNode }) {
  return <StateFrame title={title}>{children ?? "This area is planned for a later release and isn't available yet."}</StateFrame>;
}

export function ErrorState({ title = "Something went wrong", children, action }: { title?: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-danger bg-danger-soft p-6">
      <h2 className="text-base font-semibold text-danger">{title}</h2>
      {children && <div className="text-sm text-fg">{children}</div>}
      {action}
    </div>
  );
}

export function LoadingState({ label = "Loading", rows = 4 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-[var(--radius-control)] bg-surface-muted" />
      ))}
    </div>
  );
}
