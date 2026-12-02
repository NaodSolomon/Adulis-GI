import { ROUTE_INVENTORY } from "./routes";

export const DEFAULT_AFTER_SIGN_IN = "/dashboard";

// Only known, non-public routes (and their sub-paths) are valid post-sign-in targets.
const ALLOWED_PREFIXES = Object.entries(ROUTE_INVENTORY)
  .filter(([, policy]) => policy !== "public")
  .map(([route]) => route.replace(/\/\[[^/]+\].*$/, "")); // dynamic segments: allow the static prefix

/** Accepts only same-site absolute paths under known protected routes; everything else falls back. */
export function safeNextPath(raw: unknown, fallback = DEFAULT_AFTER_SIGN_IN): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  // Reject control characters, which some browsers strip before resolving the URL.
  for (const ch of raw) {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return fallback;
  }
  let parsed: URL;
  try {
    parsed = new URL(raw, "https://agi.invalid");
  } catch {
    return fallback;
  }
  if (parsed.origin !== "https://agi.invalid") return fallback;
  const path = parsed.pathname;
  if (!ALLOWED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return fallback;
  return `${path}${parsed.search}`;
}
