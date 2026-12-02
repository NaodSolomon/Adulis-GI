// Connection details for the LOCAL Supabase stack (`supabase start`). Local development keys only;
// they are read at test time and never written to the repository.
import { spawnSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface LocalSupabase {
  url: string;
  publishableKey: string;
  secretKey: string;
  mailpitUrl: string;
  dbUrl: string;
}

export function localSupabase(): LocalSupabase {
  const r = spawnSync("pnpm exec supabase status -o json", { shell: true, encoding: "utf8" });
  const text = r.stdout ?? "";
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  if (r.status !== 0 || !json) throw new Error("Local Supabase is not running. Start it with `pnpm exec supabase start`.");
  const s = JSON.parse(json) as Record<string, string>;
  return { url: s.API_URL!, publishableKey: s.PUBLISHABLE_KEY!, secretKey: s.SECRET_KEY!, mailpitUrl: s.MAILPIT_URL!, dbUrl: s.DB_URL! };
}

/** A founder's browser session, simulated with an isolated in-memory storage. */
export function founderClient(env: LocalSupabase, planted?: { access_token: string; refresh_token: string }): SupabaseClient {
  const store = new Map<string, string>();
  if (planted) {
    // Simulates an attacker-controlled cookie/storage value: a session object the client did not obtain itself.
    store.set("agi-test-session", JSON.stringify({ ...planted, token_type: "bearer", expires_in: 600, expires_at: Math.floor(Date.now() / 1000) + 600, user: { id: "planted" } }));
  }
  return createClient(env.url, env.publishableKey, {
    auth: {
      storageKey: "agi-test-session",
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    },
  });
}

/** Waits for an email to `to` in Mailpit and returns the token_hash and type from its AGI link. */
export async function awaitEmailLink(env: LocalSupabase, to: string, type: "email" | "recovery", timeoutMs = 15_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${env.mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const body = (await res.json()) as { messages?: { ID: string }[] };
    for (const m of body.messages ?? []) {
      const msg = (await (await fetch(`${env.mailpitUrl}/api/v1/message/${m.ID}`)).json()) as { HTML?: string; Text?: string };
      const content = `${msg.HTML ?? ""} ${msg.Text ?? ""}`.replaceAll("&amp;", "&");
      const match = content.match(/\/auth\/confirm\?token_hash=([A-Za-z0-9_-]+)&type=(email|recovery)/);
      if (match && match[2] === type) {
        await fetch(`${env.mailpitUrl}/api/v1/messages`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ IDs: [m.ID] }) });
        return match[1]!;
      }
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`no ${type} email for ${to}`);
}
