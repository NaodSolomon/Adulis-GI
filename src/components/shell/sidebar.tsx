"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isActive, NAVIGATION } from "@/lib/navigation";

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="flex flex-col gap-4">
      {NAVIGATION.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className={`px-3 text-xs font-semibold uppercase tracking-wide text-fg-muted ${collapsed ? "sr-only" : ""}`}>{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const initial = item.label.charAt(0);
              if (!item.available) {
                return (
                  <li key={item.href}>
                    <span aria-disabled="true" title={`${item.label}: not available yet`} className="flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] px-3 text-sm text-fg-muted opacity-70">
                      <span aria-hidden="true" className="inline-flex w-5 justify-center font-semibold">{initial}</span>
                      <span className={collapsed ? "sr-only" : ""}>{item.label}</span>
                      {!collapsed && <span className="ml-auto rounded border border-line px-1.5 text-[11px]">Soon</span>}
                      {collapsed && <span className="sr-only"> (not available yet)</span>}
                    </span>
                  </li>
                );
              }
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={`flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] px-3 text-sm ${active ? "bg-accent-soft font-semibold text-fg" : "text-fg hover:bg-surface-muted"}`}
                  >
                    <span aria-hidden="true" className={`inline-flex w-5 justify-center font-semibold ${active ? "text-accent" : ""}`}>{initial}</span>
                    <span className={collapsed ? "sr-only" : ""}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Mobile: modal navigation drawer on the native <dialog> (focus containment and Escape from the platform). */
export function MobileNav() {
  const drawer = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface text-fg lg:hidden"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}
        data-testid="open-navigation"
      >
        <span aria-hidden="true" className="text-lg leading-none">≡</span>
      </button>
      <dialog
        ref={drawer}
        aria-label="Navigation"
        className="m-0 h-full max-h-none w-[min(18rem,85vw)] border-r border-line bg-surface p-4 text-fg backdrop:bg-black/50 lg:hidden"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current?.close(); // backdrop click
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm font-semibold">Adulis Growth Intelligence</span>
          <button type="button" className="min-h-11 min-w-11 rounded-[var(--radius-control)] text-fg hover:bg-surface-muted" aria-label="Close navigation" onClick={() => drawer.current?.close()}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <NavList collapsed={false} onNavigate={() => drawer.current?.close()} />
      </dialog>
    </>
  );
}

/** Desktop (lg and up): collapsible sidebar; the collapsed state is remembered per browser. */
export function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem("agi-sidebar") === "collapsed") queueMicrotask(() => setCollapsed(true));
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      window.localStorage.setItem("agi-sidebar", c ? "expanded" : "collapsed");
      return !c;
    });
  };

  return (
    <aside
      data-collapsed={collapsed}
      className={`sticky top-0 hidden h-screen shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-surface p-3 lg:flex ${collapsed ? "w-16" : "w-64"}`}
      aria-label="Sidebar"
    >
      <div className="flex items-center justify-between gap-2 px-1">
        {!collapsed && <span className="text-sm font-semibold text-fg">AGI</span>}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-[var(--radius-control)] text-fg hover:bg-surface-muted"
          data-testid="toggle-sidebar"
        >
          <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
        </button>
      </div>
      <NavList collapsed={collapsed} />
    </aside>
  );
}
