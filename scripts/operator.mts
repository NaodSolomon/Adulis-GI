// Operator CLI for founder membership (no web route exists for these). Operator capability is limited to
// seats, invitations and revocation: it grants no founder login and no business-data access.
//
//   pnpm operator invite <email>       issue a single-use 48 h invitation (prints the link once)
//   pnpm operator revoke <email> [--allow-last-founder]
//   pnpm operator cleanup              release expired reservations, re-apply provider bans, expire abandoned uploads
//   pnpm operator status               seat summary (no tokens, no business data)
//
// Env: DATABASE_MIGRATION_URL, APP_ORIGIN, and for revoke/cleanup SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY.
import postgres from "postgres";
import { cleanupMembership, createInvitation, MembershipError, revokeAccount } from "../src/server/auth/membership";
import { supabaseProviderAdmin } from "../src/server/auth/supabase-provider";
import { expirePendingAttachments } from "../src/server/data/sources";
import { supabaseObjectStore } from "../src/server/storage/object-store";
import { normalizeEmail } from "../src/server/auth/tokens";

const [command, arg, flag] = process.argv.slice(2);
const dbUrl = process.env.DATABASE_MIGRATION_URL;
if (!dbUrl) {
  console.error("DATABASE_MIGRATION_URL is required.");
  process.exit(1);
}
const sql = postgres(dbUrl, { max: 2, onnotice: () => {} });

function admin() {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY, APP_ORIGIN } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !SUPABASE_PUBLISHABLE_KEY || !APP_ORIGIN) {
    throw new Error("SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY and APP_ORIGIN are required.");
  }
  return supabaseProviderAdmin({ url: SUPABASE_URL, secretKey: SUPABASE_SECRET_KEY, publishableKey: SUPABASE_PUBLISHABLE_KEY, appOrigin: APP_ORIGIN });
}

try {
  if (command === "invite" && arg) {
    const origin = process.env.APP_ORIGIN;
    if (!origin) throw new Error("APP_ORIGIN is required.");
    const inv = await createInvitation(sql, { email: arg, issuer: { kind: "operator" } });
    console.log(`Invitation for ${normalizeEmail(arg)} (seat ${inv.seatNo}) expires ${inv.expiresAt.toISOString()}.`);
    console.log("Deliver this link privately; it is shown only once and works once:");
    console.log(`${new URL(origin).origin}/invite#${inv.token}`);
  } else if (command === "revoke" && arg) {
    const [acct] = await sql<{ id: string }[]>`select id from agi.account where email = ${normalizeEmail(arg)} and status = 'active'`;
    if (!acct) throw new MembershipError("not_found");
    const result = await revokeAccount(sql, admin(), { accountId: acct.id, actor: { kind: "operator" }, allowLastActiveFounder: flag === "--allow-last-founder" });
    console.log(`Revoked. Provider ban ${result.providerBanned ? "applied" : "FAILED: run 'pnpm operator cleanup' to retry"}.`);
  } else if (command === "cleanup") {
    const result = await cleanupMembership(sql, admin());
    // Abandoned uploads (never completed within 2 h): delete partial objects and release reserved quota. No file is read.
    const expired = await expirePendingAttachments(sql, supabaseObjectStore({ url: process.env.SUPABASE_URL!, secretKey: process.env.SUPABASE_SECRET_KEY! }));
    console.log(`Cleanup done. Provider bans failed: ${result.bansFailed}. Abandoned uploads expired: ${expired}.`);
  } else if (command === "status") {
    const seats = await sql`select seat_no, state, expires_at from agi.seat_reservation order by seat_no`;
    for (const s of seats) console.log(`seat ${s.seat_no}: ${s.state}${s.expires_at ? ` (reservation expires ${new Date(s.expires_at).toISOString()})` : ""}`);
  } else {
    console.error("Usage: operator invite <email> | revoke <email> [--allow-last-founder] | cleanup | status");
    process.exitCode = 2;
  }
} catch (error) {
  console.error(error instanceof MembershipError ? `Refused: ${error.code}` : `Failed: ${(error as Error).message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
