const INTERNAL_PREFIXES = ["/app", "/api/v1", "/mfa", "/reset-password"];

/** Accepts only same-site absolute paths under known prefixes; everything else falls back. */
export function safeNextPath(raw: unknown, fallback = "/app"): string {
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
  if (!INTERNAL_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return fallback;
  return `${path}${parsed.search}`;
}
