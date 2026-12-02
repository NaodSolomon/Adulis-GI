// Notes (AGI-L1-005). Private notes are visible only to their author and shared notes to every founder. The database
// enforces this with FORCE RLS keyed on the acting founder (D-41), so every read and write runs inside withFounder.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import { NotFoundError, parseOrThrow, requiredText, uuid, ValidationError, version, withFounder } from "./common";

export const NOTE_TARGETS = {
  opportunity: "cycle_id",
  organization: "organization_id",
  investor: "investor_id",
  startup: "startup_id",
  report: "report_id",
  source: "source_id",
  application: "application_id",
} as const;
export type NoteTarget = keyof typeof NOTE_TARGETS;
export const isNoteTarget = (t: string): t is NoteTarget => Object.hasOwn(NOTE_TARGETS, t);

export interface NoteRow { id: string; body: string; visibility: "private" | "shared"; author_id: string; author: string | null; version: number; created_at: Date; updated_at: Date }

export async function listNotes(sql: Sql, actor: string, target: NoteTarget, targetId: string): Promise<NoteRow[]> {
  if (!uuid.safeParse(targetId).success) return [];
  return withFounder(sql, actor, (tx) => tx.unsafe<NoteRow[]>(
    `select n.id, n.body, n.visibility, n.author_id, a.email as author, n.version, n.created_at, n.updated_at
       from agi.note n join agi.account a on a.id = n.author_id
      where n.${NOTE_TARGETS[target]} = $1 and n.archived_at is null order by n.created_at`,
    [targetId],
  ));
}

const body = requiredText(20_000);
const visibility = z.enum(["private", "shared"]).default("private");

export async function addNote(sql: Sql, actor: string, target: NoteTarget, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ targetId: uuid, body, visibility }), input);
  await withFounder(sql, actor, async (tx) => {
    const [n] = await tx.unsafe<{ id: string }[]>(
      `insert into agi.note (author_id, visibility, body, ${NOTE_TARGETS[target]}, created_by) values ($1, $2, $3, $4, $1) returning id`,
      [actor, v.visibility, v.body, v.targetId],
    ).catch((e: { code?: string }) => {
      if (e.code === "23503") throw new NotFoundError();
      throw e;
    });
    // The audit trail records that a note exists, never its text.
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "note.created", targetType: "note", targetId: n!.id, outcome: "success" });
  });
}

/** Only the author may change or archive a note; anyone else's note behaves as if it does not exist. */
export async function updateNote(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, body, visibility }), input);
  await withFounder(sql, actor, async (tx) => {
    const [cur] = await tx<{ author_id: string; version: number }[]>`select author_id, version from agi.note where id = ${v.id} and archived_at is null`;
    if (!cur || cur.author_id !== actor) throw new NotFoundError();
    const r = await tx`update agi.note set body = ${v.body}, visibility = ${v.visibility}, updated_by = ${actor} where id = ${v.id} and version = ${v.version}`;
    if (r.count !== 1) throw new ValidationError({ body: "This note changed since you opened it. Reload and try again." });
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "note.updated", targetType: "note", targetId: v.id, outcome: "success" });
  });
}

export async function archiveNote(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid }), input);
  await withFounder(sql, actor, async (tx) => {
    const r = await tx`update agi.note set archived_at = now(), archived_by = ${actor}, updated_by = ${actor} where id = ${v.id} and author_id = ${actor} and archived_at is null`;
    if (r.count !== 1) throw new NotFoundError();
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "note.archived", targetType: "note", targetId: v.id, outcome: "success" });
  });
}
