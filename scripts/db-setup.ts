/**
 * Brings the database up to date: `npm run db:setup`.
 *
 * 1. Applies any migration in /drizzle that has not been applied yet.
 * 2. Fills empty tables with the site's built-in content (never overwrites).
 *
 * It also runs before every build. With `--optional` it does nothing when no
 * DATABASE_URL is set, so the site can still be built without a database.
 */
import "./env";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { seedDatabase } from "../src/server/content/seed";
import { closeDb, getDb } from "../src/server/db/client";
import { env, hasDatabase } from "../src/server/env";
import { describeError, isDatabaseUnreachable } from "../src/server/errors";

/** Where the database is, without the user name or password. */
function databaseHost(): string {
  try {
    return new URL(env.databaseUrl).host;
  } catch {
    return "the address in DATABASE_URL";
  }
}

async function main() {
  const optional = process.argv.includes("--optional");
  if (!hasDatabase()) {
    if (optional) {
      console.log("[db] DATABASE_URL is not set: skipping migrations. The site will use its built-in content.");
      return;
    }
    throw new Error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
  }

  const db = getDb();
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("[db] migrations are up to date");
  await seedDatabase(db, (message) => console.log(`[db] ${message}`));
  console.log("[db] content is in place");
}

main()
  .catch((error) => {
    if (isDatabaseUnreachable(error)) {
      console.error(`[db] setup failed: the database at ${databaseHost()} cannot be reached.`);
      console.error("[db] For local development, start it first in another terminal: npm run db:dev");
    } else {
      console.error("[db] setup failed:", describeError(error));
    }
    process.exitCode = 1;
  })
  .finally(() => closeDb());
