// Disposable test database: a fresh database per test file, migrated twice (repeat-safety), plus a LOGIN role
// that is a member of agi_runtime. Synthetic data only. Requires TEST_DATABASE_ADMIN_URL (a role that can
// create databases and roles, e.g. the local Supabase "postgres" role or a CI postgres service).
import { randomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres, { type Sql } from "postgres";

export interface TestDb {
  name: string;
  owner: Sql; // migration/owner role (operator)
  runtime: Sql; // least-privilege web runtime role
  runtimeUrl: string;
  ownerUrl: string;
  adminUrl: string;
  migrationsApplied: number;
  newRuntimeClient(): Sql;
  drop(): Promise<void>;
}

export function adminUrl(): string {
  const url = process.env.TEST_DATABASE_ADMIN_URL;
  if (!url) throw new Error("TEST_DATABASE_ADMIN_URL is required for database integration tests");
  return url;
}

const quiet = { onnotice: () => {}, max: 1 } as const;

export async function createTestDb(): Promise<TestDb> {
  const base = new URL(adminUrl());
  const name = `agi_it_${randomBytes(6).toString("hex")}`;
  const admin = postgres(base.toString(), quiet);
  const password = randomBytes(18).toString("base64url");
  await admin.unsafe(`create database ${name}`);
  await admin.unsafe(`do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'agi_app_test') then create role agi_app_test login; end if;
    end $$`);
  await admin.unsafe(`alter role agi_app_test login password '${password}'`);
  await admin.end();

  const ownerUrl = new URL(base);
  ownerUrl.pathname = `/${name}`;
  const owner = postgres(ownerUrl.toString(), { onnotice: () => {}, max: 4 });
  const db = drizzle(owner);
  await migrate(db, { migrationsFolder: "drizzle" });
  await migrate(db, { migrationsFolder: "drizzle" }); // repeated execution must be a no-op
  const [row] = await owner<{ n: number }[]>`select count(*)::int as n from drizzle.__drizzle_migrations`;
  await owner.unsafe("grant agi_runtime to agi_app_test");

  const runtimeUrl = new URL(ownerUrl);
  runtimeUrl.username = "agi_app_test";
  runtimeUrl.password = password;
  const clients: Sql[] = [];
  const newRuntimeClient = () => {
    const c = postgres(runtimeUrl.toString(), { onnotice: () => {}, max: 1 });
    clients.push(c);
    return c;
  };
  const runtime = postgres(runtimeUrl.toString(), { onnotice: () => {}, max: 4 });

  return {
    name,
    owner,
    runtime,
    runtimeUrl: runtimeUrl.toString(),
    ownerUrl: ownerUrl.toString(),
    adminUrl: base.toString(),
    migrationsApplied: row?.n ?? 0,
    newRuntimeClient,
    async drop() {
      await Promise.allSettled([runtime.end({ timeout: 2 }), owner.end({ timeout: 2 }), ...clients.map((c) => c.end({ timeout: 2 }))]);
      const a = postgres(base.toString(), quiet);
      await a.unsafe(`drop database if exists ${name} with (force)`);
      await a.end();
    },
  };
}
