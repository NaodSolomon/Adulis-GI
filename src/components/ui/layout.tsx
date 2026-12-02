import Link from "next/link";

export function PageHeader({ title, description, actions, breadcrumbs }: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumbs?: { href?: string; label: string }[];
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-line pb-4">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-fg-muted">
            {breadcrumbs.map((b, i) => (
              <li key={`${b.label}-${i}`} className="flex items-center gap-1">
                {i > 0 && <span aria-hidden="true">/</span>}
                {b.href ? <Link className="underline-offset-2 hover:underline" href={b.href}>{b.label}</Link> : <span aria-current="page">{b.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-fg sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 max-w-prose text-sm text-fg-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ title, children, footer }: { title?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:p-5" aria-label={title}>
      {title && <h2 className="text-base font-semibold text-fg">{title}</h2>}
      <div className="text-sm text-fg">{children}</div>
      {footer && <div className="border-t border-line pt-3">{footer}</div>}
    </section>
  );
}

/** Definition list for record details (label/value pairs). Unknown values render explicitly, never as blanks. */
export function DetailList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
      {items.map((it) => (
        <div key={it.label} className="contents">
          <dt className="text-sm font-medium text-fg-muted">{it.label}</dt>
          <dd className="text-sm text-fg">{it.value ?? <span className="text-fg-muted">Unknown</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
