// In-memory ObjectStore for real-PostgreSQL tests (the storage provider is mocked here; real storage is covered by
// the local Supabase tests).
import type { ObjectStore } from "@/server/storage/object-store";

export class FakeStore implements ObjectStore {
  objects = new Map<string, Uint8Array>();
  downloads: { key: string; fileName: string; seconds: number }[] = [];
  async createUploadUrl(key: string) {
    return `https://storage.example.invalid/upload/${key}?token=synthetic`;
  }
  /** Simulates the browser's direct upload. */
  put(key: string, bytes: Uint8Array) {
    this.objects.set(key, bytes);
  }
  async read(key: string) {
    return this.objects.get(key) ?? null;
  }
  async remove(key: string) {
    this.objects.delete(key);
  }
  async upload(key: string, bytes: Uint8Array) {
    if (this.objects.has(key)) throw new Error("exists");
    this.objects.set(key, bytes);
  }
  async createDownloadUrl(key: string, fileName: string, seconds: number) {
    this.downloads.push({ key, fileName, seconds });
    return `https://storage.example.invalid/download/${key}?expires=${seconds}`;
  }
}
