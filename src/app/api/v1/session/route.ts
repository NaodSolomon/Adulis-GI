// Minimal protected API used to verify that direct API access requires a full founder session.
import { NextResponse } from "next/server";
import { ABSOLUTE_LIFETIME_MS } from "@/server/auth/policy";
import { requireFounderApi } from "@/server/auth/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = await requireFounderApi();
  if (!guard.ok) return guard.response;
  return NextResponse.json(
    { account_id: guard.accountId, email: guard.email, session_ends_at: new Date(guard.startedAt.getTime() + ABSOLUTE_LIFETIME_MS).toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
