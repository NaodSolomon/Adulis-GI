export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-accent">Adulis Growth Intelligence</p>
      <div className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-5 shadow-sm sm:p-6">{children}</div>
    </main>
  );
}
