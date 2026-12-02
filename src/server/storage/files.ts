// Attachment rules (AGI-L1-005, D-22/D-23): allowed types, size and quota limits, safe display names, and content
// sniffing so a file is only accepted when its bytes match its declared type.

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** 70% of the 1 GB free storage tier (D-22): beyond this, files move to B2 before more uploads are accepted. */
export const STORAGE_QUOTA_BYTES = 700 * 1024 * 1024;
export const MAX_PENDING_PER_ACCOUNT = 5;
/** Pending uploads older than this no longer reserve quota and may be cleaned up. */
export const PENDING_TTL_MS = 2 * 60 * 60 * 1000;
export const DOWNLOAD_URL_SECONDS = 60;

export const MEDIA_TYPES = {
  "application/pdf": { ext: ["pdf"], label: "PDF" },
  "image/png": { ext: ["png"], label: "PNG image" },
  "image/jpeg": { ext: ["jpg", "jpeg"], label: "JPEG image" },
  "image/webp": { ext: ["webp"], label: "WebP image" },
  "text/plain": { ext: ["txt", "md"], label: "Text" },
  "text/csv": { ext: ["csv"], label: "CSV" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { ext: ["docx"], label: "Word document" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { ext: ["xlsx"], label: "Excel workbook" },
} as const;
export type MediaType = keyof typeof MEDIA_TYPES;
export const isMediaType = (t: string): t is MediaType => Object.hasOwn(MEDIA_TYPES, t);
export const ACCEPT = Object.entries(MEDIA_TYPES).flatMap(([t, v]) => [t, ...v.ext.map((e) => `.${e}`)]).join(",");

/** A display-safe file name: no path, no control or reserved characters, bounded length, extension kept. */
export function safeFileName(raw: string): string {
  const base = raw.normalize("NFC").split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/[^\p{L}\p{N} ._()-]/gu, "_")
    .replace(/\s+/g, " ")
    .replace(/_+/g, "_")
    .replace(/^[.\s_]+|[.\s]+$/g, "");
  if (!cleaned) return "file";
  if (cleaned.length <= 120) return cleaned;
  const dot = cleaned.lastIndexOf(".");
  const ext = dot > 0 && cleaned.length - dot <= 6 ? cleaned.slice(dot) : "";
  return cleaned.slice(0, 120 - ext.length).trimEnd() + ext;
}

export const extensionOf = (name: string) => (name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "");
export const extensionMatches = (name: string, type: MediaType) => (MEDIA_TYPES[type].ext as readonly string[]).includes(extensionOf(name));

const startsWith = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** True when the bytes are plausibly of the declared type (magic numbers; UTF-8 without NULs for text). */
export function contentMatches(bytes: Uint8Array, type: MediaType): boolean {
  switch (type) {
    case "application/pdf":
      return startsWith(bytes, ascii("%PDF-"));
    case "image/png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/jpeg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/webp":
      return startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]);
    case "text/plain":
    case "text/csv":
      if (bytes.includes(0)) return false;
      try {
        new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        return true;
      } catch {
        return false;
      }
  }
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
