// Object backup and restore (D-20 storage mirror, verified locally in AGI-L1-008). Operator/CI use only. Each file is
// written under its SHA-256 and checked against the hash recorded in agi.attachment, both on backup and on restore.
// The backup directory holds private files: it must be encrypted before upload and never be committed or kept in CI logs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Sql } from "postgres";
import type { ObjectStore } from "./object-store";
import { sha256Hex } from "./files";

export interface ManifestEntry { key: string; sha256: string; bytes: number; contentType: string }

/** Copies every available attachment to `dir` and writes manifest.json. Fails on any hash mismatch. */
export async function backupObjects(sql: Sql, store: ObjectStore, dir: string): Promise<ManifestEntry[]> {
  mkdirSync(dir, { recursive: true });
  const rows = await sql<{ storage_key: string; sha256: string; media_type: string }[]>`
    select storage_key, sha256, media_type from agi.attachment where state = 'available' order by storage_key`;
  const manifest: ManifestEntry[] = [];
  for (const r of rows) {
    const bytes = await store.read(r.storage_key);
    if (!bytes) throw new Error(`backup: object missing for ${r.storage_key}`);
    const hash = await sha256Hex(bytes);
    if (hash !== r.sha256) throw new Error(`backup: hash mismatch for ${r.storage_key}`);
    writeFileSync(join(dir, hash), bytes);
    manifest.push({ key: r.storage_key, sha256: hash, bytes: bytes.byteLength, contentType: r.media_type });
  }
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  return manifest;
}

/** Re-uploads objects that are missing from storage. Existing objects are never overwritten. */
export async function restoreObjects(store: ObjectStore, dir: string): Promise<{ restored: number; present: number }> {
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as ManifestEntry[];
  let restored = 0;
  let present = 0;
  for (const m of manifest) {
    const bytes = new Uint8Array(readFileSync(join(dir, m.sha256)));
    if ((await sha256Hex(bytes)) !== m.sha256) throw new Error(`restore: backup file corrupted for ${m.key}`);
    if (await store.read(m.key)) {
      present++;
      continue;
    }
    await store.upload(m.key, bytes, m.contentType);
    restored++;
  }
  return { restored, present };
}
