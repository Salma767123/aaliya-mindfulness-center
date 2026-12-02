/**
 * The database connection: one pool per server process, opened on first use.
 * Used by the app and by the scripts in /scripts.
 */
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env, hasDatabase } from "../env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

const store = globalThis as unknown as { __amcPool?: Pool; __amcDb?: Database };

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set.");
    this.name = "DatabaseNotConfiguredError";
  }
}

export function getPool(): Pool {
  if (!hasDatabase()) throw new DatabaseNotConfiguredError();
  if (!store.__amcPool) {
    const pool = new Pool({
      connectionString: env.databaseUrl,
      // A serverless function handles one request at a time, so a few connections are plenty.
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
    // A dropped idle connection must not take the process down.
    pool.on("error", (error) => console.error("[db] idle connection error:", error.message));
    store.__amcPool = pool;
  }
  return store.__amcPool;
}

export function getDb(): Database {
  if (!store.__amcDb) store.__amcDb = drizzle(getPool(), { schema });
  return store.__amcDb;
}

/** For scripts: close the pool so the process can exit. */
export async function closeDb(): Promise<void> {
  const pool = store.__amcPool;
  store.__amcPool = undefined;
  store.__amcDb = undefined;
  if (pool) await pool.end();
}

export { schema };
