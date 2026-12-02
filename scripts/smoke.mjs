// Smoke test: start the production build (`pnpm build` first) and check the
// landing page, the baseline security headers and the 404 path over real HTTP.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = process.env.SMOKE_PORT ?? "3100";
const base = `http://127.0.0.1:${port}`;
const expectedHeaders = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-robots-tag": "noindex, nofollow",
};

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--port", port, "--hostname", "127.0.0.1"],
  { stdio: ["ignore", "inherit", "inherit"] },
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

try {
  const home = await waitForServer(`${base}/`);
  const html = await home.text();
  check("GET / returns 200", () => assert.equal(home.status, 200));
  check("GET / shows the not-ready notice", () => assert.match(html, /not ready for confidential data/));
  check("X-Powered-By header is absent", () => assert.equal(home.headers.get("x-powered-by"), null));
  for (const [name, value] of Object.entries(expectedHeaders)) {
    check(`header ${name}`, () => assert.equal(home.headers.get(name), value));
  }
  const missing = await fetch(`${base}/this-route-does-not-exist`);
  check("unknown route returns 404", () => assert.equal(missing.status, 404));
} catch (error) {
  failed++;
  console.error(`  FAIL smoke run: ${error.message}`);
} finally {
  server.kill();
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
