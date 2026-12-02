import { describe, expect, it } from "vitest";
import { parseServerConfig } from "@/server/auth/config";
import { safeNextPath } from "@/server/auth/redirect";
import { hashIdentifier, hashToken, newInvitationToken, normalizeEmail, TOKEN_PATTERN } from "@/server/auth/tokens";
import { passwordSchema } from "@/server/auth/membership";
import { totp } from "../support/totp";

describe("safeNextPath (open-redirect protection)", () => {
  it.each([
    "https://evil.example/app",
    "//evil.example/app",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "/app\u0000",
    "/\tevil",
    "app",
    "",
    "/../../etc",
    "/sign-in",
    "/unknown",
    `/${"a".repeat(600)}`,
  ])("rejects %j", (raw) => {
    expect(safeNextPath(raw)).toBe("/dashboard");
  });

  it("rejects non-strings", () => {
    expect(safeNextPath(undefined)).toBe("/dashboard");
    expect(safeNextPath(["/dashboard"])).toBe("/dashboard");
  });

  it.each(["/dashboard", "/mfa/enroll", "/reset-password", "/api/v1/session", "/dashboard?x=1"])("accepts internal path %j", (raw) => {
    expect(safeNextPath(raw)).toBe(raw);
  });
});

describe("parseServerConfig (fail closed)", () => {
  const valid = {
    SUPABASE_URL: "https://project.supabase.example",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_placeholder_value",
    SUPABASE_SECRET_KEY: "sb_secret_placeholder_value_xxxx",
    DATABASE_URL: "postgresql://agi_app@db.example:5432/postgres",
    APP_ORIGIN: "https://agi.example",
  };

  it("accepts a complete configuration and normalizes the origin", () => {
    const r = parseServerConfig({ ...valid, APP_ORIGIN: "https://agi.example/some/path", NODE_ENV: "production", TRUSTED_CLIENT_IP_HEADER: "x-nf-client-connection-ip" });
    expect(r.ok && r.config.appOrigin).toBe("https://agi.example");
  });

  it("rejects missing values and reports names only, never values", () => {
    const r = parseServerConfig({ ...valid, SUPABASE_SECRET_KEY: undefined, DATABASE_URL: "mysql://x" });
    expect(r).toEqual({ ok: false, invalid: ["DATABASE_URL", "SUPABASE_SECRET_KEY"] });
    expect(JSON.stringify(r)).not.toContain("placeholder");
  });

  it("rejects an empty environment", () => {
    expect(parseServerConfig({}).ok).toBe(false);
  });

  it("requires TLS origins in production (local hosts excepted for smoke tests)", () => {
    expect(parseServerConfig({ ...valid, APP_ORIGIN: "http://agi.example", NODE_ENV: "production" }).ok).toBe(false);
    expect(parseServerConfig({ ...valid, SUPABASE_URL: "http://project.example", NODE_ENV: "production" }).ok).toBe(false);
    expect(parseServerConfig({ ...valid, APP_ORIGIN: "http://127.0.0.1:3000", NODE_ENV: "production", TRUSTED_CLIENT_IP_HEADER: "x-test-client-ip" }).ok).toBe(true);
  });

  it("refuses to run in production without the trusted client-IP header (shared rate-limit bucket otherwise)", () => {
    expect(parseServerConfig({ ...valid, NODE_ENV: "production" })).toEqual({ ok: false, invalid: ["TRUSTED_CLIENT_IP_HEADER"] });
    expect(parseServerConfig({ ...valid }).ok).toBe(true); // development/test may run without it
  });
});

describe("tokens and passwords", () => {
  it("generates 256-bit URL-safe tokens and stores only a digest", () => {
    const a = newInvitationToken();
    const b = newInvitationToken();
    expect(a).toMatch(TOKEN_PATTERN);
    expect(a).not.toBe(b);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toContain(a);
  });

  it("scopes identifier hashes", () => {
    expect(hashIdentifier("a", "x")).not.toBe(hashIdentifier("b", "x"));
  });

  it("normalizes emails", () => {
    expect(normalizeEmail("  Founder@Example.INVALID ")).toBe("founder@example.invalid");
  });

  it("follows the ASVS-aligned policy: minimum 12, maximum 128, no composition rules", () => {
    expect(passwordSchema.safeParse("short1A").success).toBe(false);
    expect(passwordSchema.safeParse("elevenchars").success).toBe(false);
    expect(passwordSchema.safeParse("    short-pad    ").success).toBe(false); // whitespace padding does not count
    expect(passwordSchema.safeParse("x".repeat(129)).success).toBe(false);
    expect(passwordSchema.safeParse("correct horse battery staple").success).toBe(true); // passphrase, no digits/uppercase
    expect(passwordSchema.safeParse("Synthetic-Passw0rd").success).toBe(true);
  });
});

describe("TOTP test helper", () => {
  it("matches the RFC 6238 SHA-1 test vector (truncated to 6 digits)", () => {
    // Secret "12345678901234567890"; at T=59 s the 8-digit code is 94287082.
    expect(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
  });
});
