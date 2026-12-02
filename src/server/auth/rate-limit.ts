/**
 * Fixed-window rate limiting, kept in the database so it holds across serverless
 * instances. One statement per check: it creates the counter, restarts it when
 * the window has passed, or adds to it.
 */
import { sql } from "drizzle-orm";
import { getDb } from "../db/client";

export type Limit = { allowed: boolean; remaining: number; retryAfter: number };

/** Counts one attempt against `key`. `limit` attempts are allowed per `windowSeconds`. */
export async function consume(key: string, limit: number, windowSeconds: number): Promise<Limit> {
  const result = await getDb().execute(sql`
    insert into rate_limits (key, count, reset_at)
    values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at <= now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at <= now() then now() + make_interval(secs => ${windowSeconds}) else rate_limits.reset_at end
    returning count, greatest(0, extract(epoch from (reset_at - now())))::float as wait
  `);
  const row = result.rows[0] as { count: number; wait: number };
  return { allowed: row.count <= limit, remaining: Math.max(0, limit - row.count), retryAfter: row.wait };
}

/** Clears a counter, e.g. after a successful sign-in. */
export async function reset(key: string): Promise<void> {
  await getDb().execute(sql`delete from rate_limits where key = ${key}`);
}

/** Housekeeping: drops counters whose window ended long ago. Cheap, and safe to call often. */
export async function sweep(): Promise<void> {
  await getDb().execute(sql`delete from rate_limits where reset_at < now() - interval '1 day'`);
}
