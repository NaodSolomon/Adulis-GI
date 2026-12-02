// Applies Drizzle migrations with the MIGRATION (owner) role. Never run by the web runtime.
// Usage: DATABASE_MIGRATION_URL=postgres://... pnpm db:migrate
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_MIGRATION_URL;
if (!url) {
  console.error("DATABASE_MIGRATION_URL is required.");
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  const [row] = await sql<{ n: number }[]>`select count(*)::int as n from drizzle.__drizzle_migrations`;
  console.log(`migrations applied: ${row?.n ?? 0}`);
} finally {
  await sql.end();
}
