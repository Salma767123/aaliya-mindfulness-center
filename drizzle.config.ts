import { defineConfig } from "drizzle-kit";

/** Used by `npm run db:generate` to write a migration after the schema changes. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
