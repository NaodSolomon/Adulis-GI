export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-6 py-12">
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">Adulis Growth Intelligence</p>
      {children}
    </main>
  );
}
