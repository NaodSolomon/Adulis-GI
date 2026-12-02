import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6">
      <p className="text-sm font-medium uppercase tracking-wide text-accent">Adulis Growth Intelligence</p>
      <h1 className="text-2xl font-semibold text-fg">Page not found</h1>
      <p className="text-sm text-fg-muted">The page you asked for doesn&apos;t exist or isn&apos;t available yet.</p>
      <Link href="/dashboard" className="text-sm text-fg underline underline-offset-2">Go to the dashboard</Link>
    </main>
  );
}
