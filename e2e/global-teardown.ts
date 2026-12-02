import { readFileSync, rmSync } from "node:fs";
import postgres from "postgres";

export default async function globalTeardown() {
  let state: { pid?: number; dbName?: string; adminUrl?: string } = {};
  try {
    state = JSON.parse(readFileSync("e2e/.auth/state.json", "utf8"));
  } catch {
    return;
  }
  if (state.pid) {
    try {
      process.kill(state.pid);
    } catch {
      // already stopped
    }
  }
  if (state.dbName && state.adminUrl && /^agi_it_[0-9a-f]{12}$/.test(state.dbName)) {
    const sql = postgres(state.adminUrl, { max: 1, onnotice: () => {} });
    await sql.unsafe(`drop database if exists ${state.dbName} with (force)`).catch(() => undefined);
    await sql.end();
  }
  // Session cookies of synthetic founders: never kept around.
  rmSync("e2e/.auth", { recursive: true, force: true });
}
