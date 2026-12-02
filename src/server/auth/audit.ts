import type { Sql, TransactionSql } from "postgres";

export interface AuditEntry {
  actorType: "anonymous" | "account" | "operator" | "system";
  actorId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  outcome: "success" | "denied" | "failure";
  requestId?: string | null;
  /** Redacted detail only. Never include passwords, tokens, MFA secrets or recovery codes. */
  diff?: Record<string, string | number | boolean | null> | null;
}

const FORBIDDEN_KEYS = /pass|token|secret|code|otp|key|cookie|jwt/i;

export async function recordAudit(sql: Sql | TransactionSql, e: AuditEntry): Promise<void> {
  if (e.diff && Object.keys(e.diff).some((k) => FORBIDDEN_KEYS.test(k))) {
    throw new Error("audit diff contains a forbidden key");
  }
  await sql`
    insert into agi.audit_event (actor_type, actor_id, action, target_type, target_id, outcome, request_id, diff)
    values (${e.actorType}, ${e.actorId ?? null}, ${e.action}, ${e.targetType ?? null}, ${e.targetId ?? null},
            ${e.outcome}, ${e.requestId ?? null}, ${e.diff ? sql.json(e.diff) : null})`;
}
