import type { Sql } from "postgres";
import { hashIdentifier } from "./tokens";

export interface RateRule {
  limit: number;
  windowSeconds: number;
}

/** Shared limits for authentication endpoints (database-backed, so they hold across serverless instances). */
export const RATE_RULES = {
  signInPerEmail: { limit: 5, windowSeconds: 15 * 60 },
  signInPerClient: { limit: 20, windowSeconds: 15 * 60 },
  passwordResetPerEmail: { limit: 3, windowSeconds: 60 * 60 },
  invitationPerClient: { limit: 10, windowSeconds: 15 * 60 },
  mfaPerAccount: { limit: 10, windowSeconds: 15 * 60 },
  verificationResendPerEmail: { limit: 3, windowSeconds: 60 * 60 },
} satisfies Record<string, RateRule>;

/** Fixed-window counter. Returns true when the attempt is allowed. Keys are hashed. */
export async function consumeRateLimit(sql: Sql, scope: string, identifier: string, rule: RateRule): Promise<boolean> {
  const key = hashIdentifier(`rate:${scope}`, identifier);
  const [row] = await sql<{ count: number }[]>`
    insert into agi.rate_limit (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when agi.rate_limit.window_start <= now() - make_interval(secs => ${rule.windowSeconds}) then 1 else agi.rate_limit.count + 1 end,
      window_start = case when agi.rate_limit.window_start <= now() - make_interval(secs => ${rule.windowSeconds}) then now() else agi.rate_limit.window_start end
    returning count`;
  return (row?.count ?? Number.POSITIVE_INFINITY) <= rule.limit;
}
