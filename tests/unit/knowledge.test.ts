// Category: UNIT. AGI-L1-005 attachment rules, CSP connect origins and change-history diffs.
import { describe, expect, it } from "vitest";
import { diffRevisions } from "@/server/data/history";
import { buildCsp } from "@/server/security/csp";
import { contentMatches, extensionMatches, safeFileName, sha256Hex } from "@/server/storage/files";

const bytes = (...v: (number | string)[]) => new Uint8Array(v.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));

describe("safeFileName", () => {
  it.each([
    ["../../etc/passwd", "passwd"],
    ["C:\\Users\\someone\\report.pdf", "report.pdf"],
    ["  .hidden.pdf", "hidden.pdf"],
    ["a<b>c:d|e?.pdf", "a_b_c_d_e_.pdf"],
    ["bad\u0000name\u202e.pdf", "badname.pdf"],
    ["...", "file"],
    ["Ēthiopia résumé (final).docx", "Ēthiopia résumé (final).docx"],
  ])("%j -> %j", (raw, safe) => {
    expect(safeFileName(raw)).toBe(safe);
  });

  it("bounds the length and keeps the extension", () => {
    const s = safeFileName(`${"x".repeat(300)}.pdf`);
    expect(s).toHaveLength(120);
    expect(s.endsWith(".pdf")).toBe(true);
  });

  it("matches extensions to types case-insensitively", () => {
    expect(extensionMatches("A.PDF", "application/pdf")).toBe(true);
    expect(extensionMatches("a.jpeg", "image/jpeg")).toBe(true);
    expect(extensionMatches("a.pdf.exe", "application/pdf")).toBe(false);
  });
});

describe("contentMatches", () => {
  it("accepts real signatures and rejects disguised files", () => {
    expect(contentMatches(bytes("%PDF-1.7\n"), "application/pdf")).toBe(true);
    expect(contentMatches(bytes("<html><script>"), "application/pdf")).toBe(false);
    expect(contentMatches(bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0), "image/png")).toBe(true);
    expect(contentMatches(bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg")).toBe(true);
    expect(contentMatches(bytes("RIFF", 0, 0, 0, 0, "WEBPVP8 "), "image/webp")).toBe(true);
    expect(contentMatches(bytes("PK", 3, 4, 20), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(true);
    expect(contentMatches(bytes("MZ", 0x90, 0), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")).toBe(false);
  });

  it("requires valid UTF-8 without NUL bytes for text", () => {
    expect(contentMatches(new TextEncoder().encode("name,amount\nSynthetic,1"), "text/csv")).toBe(true);
    expect(contentMatches(bytes("abc", 0, "def"), "text/plain")).toBe(false);
    expect(contentMatches(bytes(0xc3, 0x28), "text/plain")).toBe(false);
  });

  it("hashes with SHA-256", async () => {
    expect(await sha256Hex(new TextEncoder().encode("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("CSP connect-src", () => {
  it("allows only self plus the explicitly listed storage origin", () => {
    const csp = buildCsp("n", { development: false, https: true, connect: ["https://storage.example.invalid"] });
    expect(csp).toContain("connect-src 'self' https://storage.example.invalid;");
    expect(buildCsp("n", { development: false, https: true })).toContain("connect-src 'self';");
  });
});

describe("diffRevisions", () => {
  it("lists created and changed fields newest first, ignoring bookkeeping columns", () => {
    const d = new Date("2026-12-01T00:00:00Z");
    const out = diffRevisions([
      { version: 2, changed_at: d, by: "b@example.invalid", snapshot: { title: "New", verification: "verified", version: 2, updated_at: "x" } },
      { version: 1, changed_at: d, by: "a@example.invalid", snapshot: { title: "Old", verification: "verified", version: 1, updated_at: "y" } },
    ]);
    expect(out.map((e) => e.version)).toEqual([2, 1]);
    expect(out[0]!.changes).toEqual([{ field: "title", from: "Old", to: "New" }]);
    expect(out[1]!.created).toBe(true);
  });
});
