// THROWAWAY AGI-L0-002 feasibility proof. Synthetic data only; not production code.
// Creates a disposable PostgreSQL cluster in the OS temp directory, runs the checks,
// writes evidence/proof-results.json, then stops and deletes the cluster.
//
// Usage: PG_BIN="C:/Program Files/PostgreSQL/18/bin" node run.mjs
import { spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as age from "age-encryption";
import postgres from "postgres";

const PG_BIN = process.env.PG_BIN;
if (!PG_BIN) throw new Error("Set PG_BIN to the PostgreSQL bin directory");
const exe = (name) => join(PG_BIN, process.platform === "win32" ? `${name}.exe` : name);
const port = Number(process.env.PROOF_PORT ?? 55432);
const work = mkdtempSync(join(tmpdir(), "agi-l0-002-"));
const dataDir = join(work, "data");
const url = (user, db) => `postgres://${user}@127.0.0.1:${port}/${db}`;
const quiet = { onnotice: () => {}, max: 1 };

const results = [];
const metrics = {};
function record(id, name, pass, detail = "") {
  results.push({ id, name, pass, detail });
  console.log(`${pass ? "  PASS" : "  FAIL"} ${id} ${name}${detail ? ` (${detail})` : ""}`);
}
function run(name, args, opts = {}) {
  const r = spawnSync(exe(name), args, { encoding: "utf8", ...opts });
  if (r.status !== 0) throw new Error(`${name} exited ${r.status}: ${r.stderr || r.stdout}`);
  return r;
}
async function deniedWith(sql, text) {
  try {
    await sql.unsafe(text);
    return "allowed";
  } catch (e) {
    return e.code; // 42501 insufficient_privilege
  }
}
function percentile(sorted, p) {
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
function encrypt(plain, key) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from("AGIBK1"), iv, c.getAuthTag(), body]);
}
function decrypt(blob, key) {
  if (blob.subarray(0, 6).toString() !== "AGIBK1") throw new Error("bad header");
  const d = createDecipheriv("aes-256-gcm", key, blob.subarray(6, 18));
  d.setAuthTag(blob.subarray(18, 34));
  return Buffer.concat([d.update(blob.subarray(34)), d.final()]);
}

const clients = [];
const client = (user, db, opts = {}) => {
  const c = postgres(url(user, db), { ...quiet, ...opts });
  clients.push(c);
  return c;
};

let started = false;
try {
  // ---- Disposable cluster -------------------------------------------------
  run("initdb", ["-D", dataDir, "-U", "agi_admin", "--auth=trust", "--encoding=UTF8", "--no-locale"]);
  run("pg_ctl", ["-D", dataDir, "-l", join(work, "server.log"), "-w", "-o", `-p ${port} -c listen_addresses=127.0.0.1`, "start"], { stdio: "ignore" });
  started = true;
  const admin = client("agi_admin", "postgres");
  metrics.server_version = (await admin`show server_version`)[0].server_version;
  await admin.unsafe(`
    create role agi_migrator login;
    create role agi_web login;
    create role agi_backup login;
    grant pg_read_all_data to agi_backup;`);
  await admin.unsafe("create database agi_proof owner agi_migrator"); // cannot share an implicit transaction
  const adminProof = client("agi_admin", "agi_proof");
  await adminProof.unsafe("revoke create on schema public from public; alter schema public owner to agi_migrator;");

  // ---- P1 Drizzle migration (fresh + re-run) ------------------------------
  const mig = client("agi_migrator", "agi_proof");
  const db = drizzle(mig);
  await migrate(db, { migrationsFolder: "./drizzle" });
  await migrate(db, { migrationsFolder: "./drizzle" });
  const tables = (await mig`select count(*)::int n from information_schema.tables where table_schema='public'`)[0].n;
  const applied = (await mig`select count(*)::int n from drizzle.__drizzle_migrations`)[0].n;
  record("P1", "Drizzle migration applies to fresh PostgreSQL and re-run is a no-op", tables === 8 && applied === 1, `${tables} tables, ${applied} migration row`);

  // Runtime grants: web role gets DML except UPDATE/DELETE on the audit log.
  await mig.unsafe(`
    grant usage on schema public to agi_web;
    grant select, insert, update, delete on all tables in schema public to agi_web;
    revoke update, delete, truncate on audit_event from agi_web;
    insert into seat_reservation (seat_no) values (1), (2), (3);`);

  // ---- P2 Least privilege / append-only audit -----------------------------
  const web = client("agi_web", "agi_proof");
  await web`insert into audit_event (actor, action, detail) values ('synthetic', 'proof', '{}'::jsonb)`;
  const checks = {
    update_audit: await deniedWith(web, "update audit_event set action = 'x'"),
    delete_audit: await deniedWith(web, "delete from audit_event"),
    drop_table: await deniedWith(web, "drop table note"),
    create_table: await deniedWith(web, "create table intruder (id int)"),
    read_migrations: await deniedWith(web, "select * from drizzle.__drizzle_migrations"),
  };
  record("P2", "Runtime role can append audit but cannot alter it, drop, create or read migration state",
    Object.values(checks).every((c) => c === "42501"), JSON.stringify(checks));

  // ---- P3 Atomic three-seat limit under concurrency -----------------------
  const reserve = (sql, invitationId) => sql.begin((tx) => tx`
    with s as (
      select seat_no from seat_reservation
      where state = 'available' or (state = 'pending' and expires_at < now())
      order by seat_no limit 1 for update skip locked)
    update seat_reservation r
       set state = 'pending', invitation_id = ${invitationId}, expires_at = now() + interval '48 hours'
      from s where r.seat_no = s.seat_no
    returning r.seat_no`);
  const newInvite = async (sql, expiresSql = "now() + interval '48 hours'") => {
    const token = randomBytes(32).toString("base64url");
    const [row] = await sql.unsafe(
      `insert into invitation (token_hash, email, expires_at) values ($1, $2, ${expiresSql}) returning id`,
      [sha256(token), `founder-${randomBytes(4).toString("hex")}@example.invalid`]);
    return { id: row.id, token };
  };
  const contenders = await Promise.all(Array.from({ length: 10 }, () => newInvite(web)));
  const conns = contenders.map(() => client("agi_web", "agi_proof"));
  const outcomes = await Promise.all(contenders.map((inv, i) => reserve(conns[i], inv.id)));
  const won = outcomes.filter((r) => r.length === 1).length;
  const fourth = await reserve(web, (await newInvite(web)).id);
  record("P3", "10 concurrent seat reservations: exactly 3 succeed; a later 4th is rejected", won === 3 && fourth.length === 0, `${won} succeeded concurrently; later attempt rows=${fourth.length}`);

  await mig`update seat_reservation set expires_at = now() - interval '1 minute' where seat_no = 2`;
  const reclaimed = await reserve(web, (await newInvite(web)).id);
  record("P3b", "Expired pending seat is reclaimed before counting", reclaimed.length === 1 && reclaimed[0].seat_no === 2, `seat ${reclaimed[0]?.seat_no}`);

  // ---- P4 Single-use, 48-hour invitation ---------------------------------
  const inv = await newInvite(web);
  const ttl = (await web`select extract(epoch from expires_at - now())::int s from invitation where id = ${inv.id}`)[0].s;
  const redeem = (sql, token) => sql`
    update invitation set consumed_at = now()
     where token_hash = ${sha256(token)} and consumed_at is null and expires_at > now()
    returning id`;
  const redeemers = Array.from({ length: 8 }, () => client("agi_web", "agi_proof"));
  const redemptions = await Promise.all(redeemers.map((c) => redeem(c, inv.token)));
  const redeemedOnce = redemptions.filter((r) => r.length === 1).length;
  const expired = await newInvite(web, "now() - interval '1 minute'");
  const expiredRedeem = await redeem(web, expired.token);
  const wrongToken = await redeem(web, randomBytes(32).toString("base64url"));
  record("P4", "Invitation: 48 h expiry, single use under 8 concurrent redemptions, expired and unknown tokens rejected",
    ttl > 172_700 && ttl <= 172_800 && redeemedOnce === 1 && expiredRedeem.length === 0 && wrongToken.length === 0,
    `ttl=${ttl}s, concurrent successes=${redeemedOnce}`);

  // ---- P5 Capacity: 1,000 masters + related synthetic intelligence --------
  const t0 = Date.now();
  await web.unsafe(`
    insert into opportunity_master (title, organization, categories, summary)
      select 'Synthetic opportunity ' || g, 'Synthetic organization ' || (g % 300),
             (array['GRANT','ACCELERATOR','COMPETITION','FELLOWSHIP','LOAN'])[1 + g % 5:1 + g % 5 + g % 3],
             repeat(md5(g::text), 16)
        from generate_series(1, 1000) g;
    insert into program_cycle (master_id, cycle_label, deadline_date, deadline_precision, amount, currency, notes)
      select m.id, c::text, case when c = 1 then date '2027-01-01' + (random() * 365)::int end,
             case when c = 1 then 'date' else 'unknown' end, (random() * 100000)::numeric(18, 2), 'USD', repeat(md5(m.id::text || c), 10)
        from opportunity_master m cross join generate_series(1, 2) c;
    insert into evidence (cycle_id, source_url, excerpt)
      select c.id, 'https://example.invalid/source/' || md5(c.id::text || e), repeat(md5(c.id::text || e), 32)
        from program_cycle c cross join generate_series(1, 5) e;
    insert into directory_entity (kind, name, profile, size_hint)
      select (array['investor','organization','startup','report'])[1 + g % 4], 'Synthetic entity ' || g, repeat(md5(g::text), 25), g
        from generate_series(1, 2000) g;
    insert into note (owner_seat, target_id, body)
      select 1 + g % 3, (select id from opportunity_master order by id limit 1 offset (g % 1000)), repeat(md5(g::text), 12)
        from generate_series(1, 3000) g;
    insert into audit_event (actor, action, detail)
      select 'seat-' || (1 + g % 3), 'synthetic.edit', jsonb_build_object('target', md5(g::text), 'field', 'title', 'n', g)
        from generate_series(1, 20000) g;`);
  metrics.seed_ms = Date.now() - t0;
  await adminProof.unsafe("vacuum analyze");
  const counts = await adminProof`
    select relname as table, n_live_tup::int as rows, pg_total_relation_size(relid)::bigint as bytes
      from pg_stat_user_tables where schemaname = 'public' order by bytes desc`;
  const dbBytes = Number((await adminProof`select pg_database_size('agi_proof') b`)[0].b);
  metrics.tables = counts.map((r) => ({ table: r.table, rows: r.rows, bytes: Number(r.bytes) }));
  metrics.database_bytes = dbBytes;
  metrics.database_mib = +(dbBytes / 1048576).toFixed(2);
  record("P5", "Seeded 1,000 masters, 2,000 cycles, 10,000 evidence, 2,000 directory, 3,000 notes, 20,001+ audit rows",
    counts.find((r) => r.table === "opportunity_master")?.rows === 1000, `database ${metrics.database_mib} MiB`);

  // ---- P6 Warm list/search latency (local, informational only) ------------
  const timings = async (fn, n = 50) => {
    const out = [];
    for (let i = 0; i < n; i++) { const s = performance.now(); await fn(); out.push(performance.now() - s); }
    out.sort((a, b) => a - b);
    return { p50_ms: +percentile(out, 50).toFixed(2), p95_ms: +percentile(out, 95).toFixed(2) };
  };
  metrics.list_query = await timings(() => web`
    select c.id, m.title, c.deadline_date from program_cycle c join opportunity_master m on m.id = c.master_id
     where 'GRANT' = any(m.categories) order by c.deadline_date nulls last, c.id limit 25`);
  metrics.search_query = await timings(() => web`
    select id, title from opportunity_master where title ilike ${"%opportunity 7%"} order by title limit 25`);
  record("P6", "Warm local list/search p95 under the proposed 2 s target", metrics.list_query.p95_ms < 2000 && metrics.search_query.p95_ms < 2000,
    `list p95 ${metrics.list_query.p95_ms} ms, search p95 ${metrics.search_query.p95_ms} ms (local only)`);

  // ---- P7 Encrypted backup, tamper detection, restore and integrity -------
  const dumpFile = join(work, "agi_proof.dump");
  const b0 = Date.now();
  run("pg_dump", ["-h", "127.0.0.1", "-p", String(port), "-U", "agi_backup", "-Fc", "-f", dumpFile, "agi_proof"]);
  const plain = readFileSync(dumpFile);
  const key = randomBytes(32); // held in memory only; real key is founder-held, never in the repository
  const blob = encrypt(plain, key);
  writeFileSync(join(work, "agi_proof.dump.enc"), blob);
  rmSync(dumpFile);
  const manifest = {
    format: "pg_dump custom + AES-256-GCM", plaintext_bytes: plain.length, ciphertext_bytes: blob.length,
    plaintext_sha256: sha256(plain), ciphertext_sha256: sha256(blob), server_version: metrics.server_version,
  };
  metrics.backup_ms = Date.now() - b0;
  const tampered = Buffer.from(blob); tampered[tampered.length - 1] ^= 0x01;
  let tamperDetected = false;
  try { decrypt(tampered, key); } catch { tamperDetected = true; }
  let wrongKeyDetected = false;
  try { decrypt(blob, randomBytes(32)); } catch { wrongKeyDetected = true; }
  record("P7a", "Backup dumps with a read-only role and is encrypted; tampering and wrong key are detected", tamperDetected && wrongKeyDetected,
    `${(plain.length / 1048576).toFixed(2)} MiB dump in ${metrics.backup_ms} ms`);

  // Proposed production design: CI encrypts to an age public key; only the offline founder identity decrypts.
  const identity = await age.generateIdentity();
  const encrypter = new age.Encrypter();
  encrypter.addRecipient(await age.identityToRecipient(identity));
  const ageBlob = await encrypter.encrypt(plain);
  const decrypter = new age.Decrypter();
  decrypter.addIdentity(identity);
  const ageRoundTrip = Buffer.from(await decrypter.decrypt(ageBlob));
  const otherDecrypter = new age.Decrypter();
  otherDecrypter.addIdentity(await age.generateIdentity());
  let otherIdentityRejected = false;
  try { await otherDecrypter.decrypt(ageBlob); } catch { otherIdentityRejected = true; }
  record("P7c", "age public-key encryption: only the matching private identity decrypts; content hash round-trips",
    sha256(ageRoundTrip) === sha256(plain) && otherIdentityRejected, `${ageBlob.length} bytes ciphertext`);

  const r0 = Date.now();
  const restored = decrypt(readFileSync(join(work, "agi_proof.dump.enc")), key);
  const restoreFile = join(work, "restore.dump");
  writeFileSync(restoreFile, restored);
  await admin.unsafe("create database agi_restore owner agi_migrator");
  run("pg_restore", ["-h", "127.0.0.1", "-p", String(port), "-U", "agi_admin", "-d", "agi_restore", "--exit-on-error", restoreFile]);
  metrics.restore_ms = Date.now() - r0;
  const fingerprint = async (sql) => {
    const out = {};
    for (const t of ["invitation", "seat_reservation", "audit_event", "opportunity_master", "program_cycle", "evidence", "directory_entity", "note"]) {
      const [row] = await sql.unsafe(`select count(*)::int n, md5(coalesce(string_agg(t::text, '|' order by t::text), '')) h from ${t} t`);
      out[t] = `${row.n}:${row.h}`;
    }
    return out;
  };
  const before = await fingerprint(adminProof);
  const after = await fingerprint(client("agi_admin", "agi_restore"));
  const mismatched = Object.keys(before).filter((t) => before[t] !== after[t]);
  const restoredGrantCheck = await deniedWith(client("agi_web", "agi_restore"), "update audit_event set action = 'x'");
  record("P7b", "Decrypted restore into a clean database matches every table (row count + content hash) and keeps grants",
    sha256(restored) === manifest.plaintext_sha256 && mismatched.length === 0 && restoredGrantCheck === "42501",
    `restore ${metrics.restore_ms} ms; mismatched tables: ${mismatched.length}`);
  metrics.backup_manifest = manifest;
} catch (error) {
  record("ERR", "Proof run aborted", false, error.message.split("\n")[0]);
} finally {
  await Promise.allSettled(clients.map((c) => c.end({ timeout: 2 })));
  if (started) spawnSync(exe("pg_ctl"), ["-D", dataDir, "-m", "fast", "-w", "stop"], { stdio: "ignore" });
  if (!process.env.KEEP_WORKDIR) rmSync(work, { recursive: true, force: true });
}

const summary = { generated_at: new Date().toISOString(), node: process.version, passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length, results, metrics };
mkdirSync("evidence", { recursive: true });
writeFileSync("evidence/proof-results.json", `${JSON.stringify(summary, null, 2)}\n`);
console.log(`proof: ${summary.passed} passed, ${summary.failed} failed`);
process.exit(summary.failed === 0 ? 0 : 1);
