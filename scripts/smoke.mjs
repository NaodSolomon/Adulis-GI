// Smoke test: start the production build (`pnpm build` first) WITHOUT authentication configuration and check
// the landing page, baseline security headers, 404 handling, and that every protected surface fails closed.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const port = process.env.SMOKE_PORT ?? "3100";
const base = `http://127.0.0.1:${port}`;
const expectedHeaders = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-robots-tag": "noindex, nofollow",
};

// Deterministic "missing configuration" environment: strip every auth/database variable.
const env = { ...process.env, NODE_ENV: "production" };
for (const key of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "DATABASE_URL", "APP_ORIGIN"]) delete env[key];

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--port", port, "--hostname", "127.0.0.1"],
  { stdio: ["ignore", "inherit", "inherit"], env },
);

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`next start exited with code ${server.exitCode}`);
    try {
      return await fetch(url);
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`server did not respond within ${timeoutMs} ms`);
}

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (error) {
    failed++;
    console.error(`  FAIL ${name}: ${error.message}`);
  }
}

const get = (path, headers = {}) => fetch(`${base}${path}`, { redirect: "manual", headers });
const unavailable = (res) => {
  assert.equal(res.status, 307);
  assert.equal(new URL(res.headers.get("location"), base).pathname + new URL(res.headers.get("location"), base).search, "/access?reason=unavailable");
};

function filesUnder(dir) {
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? filesUnder(join(dir, n)) : [join(dir, n)]));
}

try {
  const home = await waitForServer(`${base}/`);
  const html = await home.text();
  check("GET / returns 200", () => assert.equal(home.status, 200));
  check("GET / shows the not-ready notice", () => assert.match(html, /not ready for confidential data/));
  check("X-Powered-By header is absent", () => assert.equal(home.headers.get("x-powered-by"), null));
  for (const [name, value] of Object.entries(expectedHeaders)) {
    check(`header ${name}`, () => assert.equal(home.headers.get(name), value));
  }
  const csp = home.headers.get("content-security-policy") ?? "";
  const nonce = csp.match(/'nonce-([A-Za-z0-9+/=]+)'/)?.[1];
  check("CSP restricts scripts to a per-request nonce with strict-dynamic", () => {
    assert.ok(nonce, "nonce missing from script-src");
    assert.match(csp, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'(;|$)/); // no unsafe-inline / unsafe-eval in production
    for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) assert.ok(csp.includes(d), d);
  });
  check("every inline and external script in the page carries the request nonce", () => {
    const scripts = [...html.matchAll(/<script(\s[^>]*)?>/g)].map((m) => m[0]);
    assert.ok(scripts.length > 0);
    for (const tag of scripts) assert.ok(tag.includes(`nonce="${nonce}"`), tag.slice(0, 80));
  });
  const second = await get("/");
  check("a fresh nonce is issued per request", () => assert.notEqual((second.headers.get("content-security-policy") ?? "").match(/'nonce-([^']+)'/)?.[1], nonce));
  check("no HSTS over plain HTTP", () => assert.equal(home.headers.get("strict-transport-security"), null));
  const missingAsset = await get("/_next/static/does-not-exist.js");
  check("unknown static asset returns 404", () => assert.equal(missingAsset.status, 404));
  const unknownRoute = await get("/this-route-does-not-exist");
  check("unknown route is denied by default (not served, no route enumeration)", () => unavailable(unknownRoute));

  const signIn = await get("/sign-in");
  const signInHtml = await signIn.text();
  check("sign-in page states the service is unavailable (no form without configuration)", () => {
    assert.equal(signIn.status, 200);
    assert.match(signInHtml, /Sign-in is unavailable/);
    assert.doesNotMatch(signInHtml, /type="password"/);
  });
  check("auth pages are not cacheable", () => assert.match(signIn.headers.get("cache-control") ?? "", /no-store/));
  const appPage = await get("/dashboard");
  check("protected page fails closed: /dashboard", () => unavailable(appPage));
  const mfaPage = await get("/mfa/enroll");
  check("identity page fails closed: /mfa/enroll", () => unavailable(mfaPage));
  const forged = await get("/dashboard", { cookie: "sb-127-auth-token=base64-forged; agi_role=founder", "x-agi-role": "founder", "x-user-id": "00000000-0000-4000-8000-000000000001" });
  check("forged cookies and role headers grant nothing", () => unavailable(forged));
  const api = await get("/api/v1/session");
  const apiBody = await api.json().catch(() => ({}));
  check("protected API fails closed with 503 JSON and no-store", () => {
    assert.equal(api.status, 503);
    assert.equal(apiBody.code, "unavailable");
    assert.match(api.headers.get("cache-control") ?? "", /no-store/);
  });
  const access = await get("/access?reason=unavailable");
  const accessHtml = await access.text();
  check("unavailable state page renders", () => {
    assert.equal(access.status, 200);
    assert.match(accessHtml, /Service unavailable/);
  });

  const serverFiles = filesUnder(".next/server").filter((f) => /\.(js|json|html)$/.test(f));
  check("build output contains no test authentication substitutes", () => {
    for (const f of serverFiles) assert.doesNotMatch(readFileSync(f, "utf8"), /FakeSessionProvider|FakeProviderAdmin/, f);
  });
  const clientFiles = filesUnder(".next/static").filter((f) => f.endsWith(".js"));
  check("client bundles reference no server secrets", () => {
    for (const f of clientFiles) assert.doesNotMatch(readFileSync(f, "utf8"), /SUPABASE_SECRET_KEY|DATABASE_URL|service_role/, f);
  });
} catch (error) {
  failed++;
  console.error(`  FAIL smoke run: ${error.message}`);
} finally {
  server.kill();
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
