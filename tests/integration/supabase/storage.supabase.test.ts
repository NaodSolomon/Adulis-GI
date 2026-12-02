// Category: REAL local Supabase Storage + REAL PostgreSQL. AGI-L1-005 private attachments (D-22, D-23), synthetic files.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { attachmentDownloadUrl, completeUpload, createSource, removeAttachment, requestUpload } from "@/server/data/sources";
import { ATTACHMENT_BUCKET, supabaseObjectStore, type ObjectStore } from "@/server/storage/object-store";
import { localSupabase, type LocalSupabase } from "../../support/local-supabase";
import { createTestDb, type TestDb } from "../../support/test-db";

let env: LocalSupabase;
let store: ObjectStore;
let db: TestDb;
let founder: string;
const run = Date.now().toString(36);
const keys: string[] = [];

/** Uploads the way the browser does: multipart PUT to the one-object signed URL. */
async function browserPut(url: string, bytes: Uint8Array | string, type: string) {
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", new Blob([bytes as BlobPart], { type }), "file");
  return fetch(url, { method: "PUT", body, headers: { "x-upsert": "false" } });
}

const tokenLifetime = (signedUrl: string) => {
  const token = new URL(signedUrl).searchParams.get("token")!;
  const claims = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as { iat: number; exp: number };
  return claims.exp - claims.iat;
};

beforeAll(async () => {
  env = localSupabase();
  store = supabaseObjectStore({ url: env.url, secretKey: env.secretKey });
  process.env.TEST_DATABASE_ADMIN_URL ??= env.dbUrl;
  db = await createTestDb();
  [{ id: founder }] = (await db.owner<{ id: string }[]>`insert into agi.account (auth_subject, email) values (gen_random_uuid(), 'storage@example.invalid') returning id`) as unknown as [{ id: string }];
});
afterAll(async () => {
  for (const k of keys) await store?.remove(k).catch(() => undefined);
  await db?.drop();
});

describe("private bucket", () => {
  it("is not publicly readable and refuses anonymous access to objects", async () => {
    const key = `sources/${crypto.randomUUID()}/${crypto.randomUUID()}`;
    keys.push(key);
    expect((await browserPut(await store.createUploadUrl(key), "synthetic text", "text/plain")).ok).toBe(true);
    expect((await fetch(`${env.url}/storage/v1/object/public/${ATTACHMENT_BUCKET}/${key}`)).ok).toBe(false);
    expect((await fetch(`${env.url}/storage/v1/object/${ATTACHMENT_BUCKET}/${key}`)).ok).toBe(false);
    expect((await fetch(`${env.url}/storage/v1/object/${ATTACHMENT_BUCKET}/${key}`, { headers: { apikey: env.publishableKey, Authorization: `Bearer ${env.publishableKey}` } })).ok).toBe(false);
  });

  it("enforces one upload per signed URL, the type allowlist and the 10 MiB limit at the bucket", async () => {
    const key = `sources/${crypto.randomUUID()}/${crypto.randomUUID()}`;
    keys.push(key);
    const url = await store.createUploadUrl(key);
    expect((await browserPut(url, "first", "text/plain")).ok).toBe(true);
    expect((await browserPut(url, "overwrite attempt", "text/plain")).ok).toBe(false);
    expect(new TextDecoder().decode((await store.read(key))!)).toBe("first");
    const html = `sources/${crypto.randomUUID()}/${crypto.randomUUID()}`;
    expect((await browserPut(await store.createUploadUrl(html), "<html></html>", "text/html")).ok).toBe(false);
    const big = `sources/${crypto.randomUUID()}/${crypto.randomUUID()}`;
    expect((await browserPut(await store.createUploadUrl(big), new Uint8Array(10 * 1024 * 1024 + 1), "application/pdf")).ok).toBe(false);
    expect(await store.read(html)).toBeNull();
    expect(await store.read(big)).toBeNull();
  });
});

describe("attachment lifecycle against real storage", () => {
  it("uploads directly, verifies on the server, downloads via a link valid for at most 60 seconds, and removes", async () => {
    const { id: sourceId } = await createSource(db.runtime, founder, { title: `Synthetic storage source ${run}`, text: "synthetic" });
    const content = new TextEncoder().encode("name,amount\nSynthetic Startup,1000\n");
    const t = await requestUpload(db.runtime, store, founder, { sourceId, fileName: "synthetic-deals.csv", size: content.byteLength });
    keys.push(`sources/${sourceId}/${t.attachmentId}`);
    expect((await browserPut(t.uploadUrl, content, t.mediaType)).ok).toBe(true);
    expect(await completeUpload(db.runtime, store, founder, { attachmentId: t.attachmentId })).toEqual({ status: "available" });

    const url = (await attachmentDownloadUrl(db.runtime, store, founder, t.attachmentId))!;
    expect(tokenLifetime(url)).toBeLessThanOrEqual(60);
    const res = await fetch(url);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toMatch(/attachment/);
    expect(await res.text()).toBe("name,amount\nSynthetic Startup,1000\n");
    // Tampering with the token is refused.
    const forged = new URL(url);
    forged.searchParams.set("token", `${forged.searchParams.get("token")!.slice(0, -4)}AAAA`);
    expect((await fetch(forged)).ok).toBe(false);

    await removeAttachment(db.runtime, store, founder, { attachmentId: t.attachmentId });
    expect(await store.read(`sources/${sourceId}/${t.attachmentId}`)).toBeNull();
    expect((await fetch(url)).ok).toBe(false);
  });

  it("rejects an upload whose bytes don't match the declared type and deletes the object", async () => {
    const { id: sourceId } = await createSource(db.runtime, founder, { title: `Synthetic disguised ${run}`, text: "synthetic" });
    const t = await requestUpload(db.runtime, store, founder, { sourceId, fileName: "disguised.pdf", size: 13 });
    keys.push(`sources/${sourceId}/${t.attachmentId}`);
    expect((await browserPut(t.uploadUrl, "not a pdf at all", t.mediaType)).ok).toBe(true);
    expect(await completeUpload(db.runtime, store, founder, { attachmentId: t.attachmentId })).toMatchObject({ status: "rejected" });
    expect(await store.read(`sources/${sourceId}/${t.attachmentId}`)).toBeNull();
  });
});
