// Disposable environment for browser tests: fresh migrated database, production server, synthetic founders.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createFounderSession } from "../tests/support/founder-session";
import { localSupabase } from "../tests/support/local-supabase";
import { seedSynthetic } from "../tests/support/synthetic-seed";
import { createTestDb } from "../tests/support/test-db";

const PORT = 3201;
const ORIGIN = `http://127.0.0.1:${PORT}`;

function storageState(cookies: { name: string; value: string }[]) {
  return {
    cookies: cookies.map((c) => ({ name: c.name, value: c.value, domain: "127.0.0.1", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" as const })),
    origins: [],
  };
}

export default async function globalSetup() {
  const env = localSupabase();
  process.env.TEST_DATABASE_ADMIN_URL ??= env.dbUrl;
  const db = await createTestDb();
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(PORT), "--hostname", "127.0.0.1"], {
    stdio: "ignore",
    detached: false,
    env: {
      ...process.env,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      SUPABASE_URL: env.url,
      SUPABASE_PUBLISHABLE_KEY: env.publishableKey,
      SUPABASE_SECRET_KEY: env.secretKey,
      DATABASE_URL: db.runtimeUrl,
      APP_ORIGIN: ORIGIN,
      TRUSTED_CLIENT_IP_HEADER: "x-test-client-ip",
    },
  });
  for (let i = 0; i < 160; i++) {
    try {
      await fetch(`${ORIGIN}/`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  const run = Date.now().toString(36);
  mkdirSync("e2e/.auth", { recursive: true });
  const accounts: string[] = [];
  for (const browser of ["chromium", "firefox"]) {
    const founder = await createFounderSession(env, db.runtime, { email: `agi-e2e-${browser}-${run}@example.test`, appOrigin: ORIGIN });
    writeFileSync(`e2e/.auth/${browser}.json`, JSON.stringify(storageState(founder.cookies)));
    accounts.push(founder.accountId);
  }
  // Opt-in synthetic dataset (screenshots for reports). Never set for the normal browser suite.
  if (process.env.AGI_SEED_SYNTHETIC === "1") await seedSynthetic(db.owner, accounts, { masters: 120 });
  writeFileSync("e2e/.auth/state.json", JSON.stringify({ pid: server.pid, dbName: db.name, adminUrl: process.env.TEST_DATABASE_ADMIN_URL, run }));
  // Keep the server alive after setup returns; teardown stops it and drops the database.
  server.unref();
  await db.runtime.end({ timeout: 2 });
  await db.owner.end({ timeout: 2 });
}
