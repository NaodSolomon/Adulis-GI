export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">
          Private internal application
        </p>
        <h1 className="text-3xl font-semibold">Adulis Growth Intelligence</h1>
      </header>

      <section
        aria-labelledby="readiness-heading"
        className="rounded-lg border border-amber-300 bg-amber-50 p-5 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
      >
        <h2 id="readiness-heading" className="text-lg font-semibold">
          Foundation build: not ready for confidential data
        </h2>
        <p className="mt-2">
          This is a Level 0 foundation build. Sign-in, data storage and business features are not
          implemented yet. Do not enter, upload or store real confidential business information.
        </p>
      </section>

      <p className="text-sm text-slate-600 dark:text-slate-400">Work order AGI-L0-001 · Level 0, Secure Foundation</p>
    </main>
  );
}
