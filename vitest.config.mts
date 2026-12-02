import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
  "server-only": fileURLToPath(new URL("./tests/support/server-only-stub.ts", import.meta.url)),
};

// Separate projects keep verification categories distinct in results:
//   unit      — pure logic, no I/O
//   db        — real PostgreSQL + mocked provider (needs TEST_DATABASE_ADMIN_URL)
//   supabase  — real local Supabase Auth + PostgreSQL (needs a running `supabase start`)
export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.{ts,tsx}"], environment: "node" } },
      { resolve: { alias }, test: { name: "db", include: ["tests/integration/db/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 120_000, fileParallelism: false } },
      { resolve: { alias }, test: { name: "supabase", include: ["tests/integration/supabase/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 120_000, fileParallelism: false } },
    ],
  },
});
