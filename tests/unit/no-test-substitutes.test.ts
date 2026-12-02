// Test substitutes must never be selectable at runtime, and secrets must stay server-side.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const sources = walk(join(process.cwd(), "src")).filter((f) => /\.(ts|tsx)$/.test(f));

describe("runtime isolation", () => {
  it("application code never imports test support or fake providers", () => {
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/from\s+["'][^"']*tests\//);
      expect(text, file).not.toMatch(/Fake(Session|Provider)/);
    }
  });

  it("has no runtime switch for selecting an auth provider", () => {
    for (const file of sources) expect(readFileSync(file, "utf8"), file).not.toMatch(/AUTH_PROVIDER|AUTH_MODE|USE_FAKE|MOCK_AUTH/);
  });

  it("never exposes server secrets through NEXT_PUBLIC_ variables", () => {
    for (const file of sources) expect(readFileSync(file, "utf8"), file).not.toMatch(/NEXT_PUBLIC_[A-Z_]*(SECRET|SERVICE|DATABASE)/);
  });

  it("marks modules holding the secret key or database connection as server-only", () => {
    const runtime = readFileSync(join(process.cwd(), "src", "server", "auth", "runtime.ts"), "utf8");
    expect(runtime).toContain('import "server-only";');
  });

  it("client components never import server runtime modules directly", () => {
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      if (/^["']use client["']/m.test(text)) {
        expect(text, file).not.toMatch(/server\/auth\/(runtime|membership|access|supabase-provider)/);
      }
    }
  });
});
