// Every page in this group must call requireFounderPage itself (enforced by tests/unit/route-inventory.test.ts);
// layouts render in parallel with pages, so a layout check alone is not relied on.
export const dynamic = "force-dynamic";

export default function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center gap-6 px-6 py-12">{children}</main>;
}
