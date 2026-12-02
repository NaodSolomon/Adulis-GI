import { createHash, randomBytes } from "node:crypto";

/** 256-bit random invitation token, URL-safe. Shown once; only its digest is stored. */
export function newInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Hash for rate-limit keys and audit references, so raw emails and IPs are never stored there. */
export function hashIdentifier(scope: string, value: string): string {
  return createHash("sha256").update(`${scope}\u0000${value}`, "utf8").digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
