import { signOutAction } from "@/app/(auth)/actions";
import { ABSOLUTE_LIFETIME_MS } from "@/server/auth/policy";
import { requireFounderPage } from "@/server/auth/runtime";

export default async function AppHome() {
  const { identity, startedAt } = await requireFounderPage("full", "/app");
  const endsAt = new Date(startedAt.getTime() + ABSOLUTE_LIFETIME_MS);
  return (
    <>
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">Adulis Growth Intelligence</p>
      <h1 className="text-2xl font-semibold">You&apos;re signed in</h1>
      <p>
        Signed in as <strong>{identity.email}</strong> with two-step verification. Your session ends at the latest at{" "}
        <time dateTime={endsAt.toISOString()}>{endsAt.toUTCString()}</time>, or after 30 minutes of inactivity.
      </p>
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
        Authentication foundation only. The application workspace arrives in a later work order. Don&apos;t store real confidential business data yet.
      </p>
      <form action={signOutAction}>
        <button type="submit" className="rounded-md border border-slate-300 px-4 py-2 font-medium hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-600 dark:hover:bg-slate-800">
          Sign out
        </button>
      </form>
    </>
  );
}
