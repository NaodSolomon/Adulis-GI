// Object-storage port (D-22: Supabase Storage private bucket now, Backblaze B2 later behind the same interface).
// Only the server holds the storage credential; browsers receive short-lived signed URLs for one object.
import { createClient } from "@supabase/supabase-js";

export const ATTACHMENT_BUCKET = "agi-attachments";

export interface ObjectStore {
  /** A one-object upload URL the browser PUTs the file to (no overwrite). */
  createUploadUrl(key: string): Promise<string>;
  /** The stored bytes, or null when the object does not exist. */
  read(key: string): Promise<Uint8Array | null>;
  remove(key: string): Promise<void>;
  /** A download URL that expires after `seconds` and forces a download with the given file name. */
  createDownloadUrl(key: string, fileName: string, seconds: number): Promise<string>;
  /** Server-side write without overwrite, used only to restore objects from a verified backup. */
  upload(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
}

export function supabaseObjectStore(opts: { url: string; secretKey: string }): ObjectStore {
  const client = createClient(opts.url, opts.secretKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const bucket = () => client.storage.from(ATTACHMENT_BUCKET);
  return {
    async createUploadUrl(key) {
      const { data, error } = await bucket().createSignedUploadUrl(key);
      if (error || !data) throw new Error("storage: could not create upload URL");
      return data.signedUrl;
    },
    async read(key) {
      const { data, error } = await bucket().download(key);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(key) {
      const { error } = await bucket().remove([key]);
      if (error) throw new Error("storage: could not remove object");
    },
    async createDownloadUrl(key, fileName, seconds) {
      const { data, error } = await bucket().createSignedUrl(key, seconds, { download: fileName });
      if (error || !data) throw new Error("storage: could not create download URL");
      return data.signedUrl;
    },
    async upload(key, bytes, contentType) {
      const { error } = await bucket().upload(key, bytes, { contentType, upsert: false });
      if (error) throw new Error("storage: could not upload object");
    },
  };
}
