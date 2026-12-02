import { AccountMenu } from "./account-menu";
import { DesktopSidebar, MobileNav } from "./sidebar";

/** Authenticated application frame: skip link, sidebar/drawer, top bar, main landmark. */
export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-canvas">
      <a href="#content" className="sr-only z-50 rounded bg-surface px-3 py-2 text-fg focus:not-sr-only focus:fixed focus:left-2 focus:top-2">
        Skip to content
      </a>
      <DesktopSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <MobileNav />
            <span className="text-sm font-semibold text-fg">Adulis Growth Intelligence</span>
          </div>
          <AccountMenu email={email} />
        </header>
        <main id="content" tabIndex={-1} className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
