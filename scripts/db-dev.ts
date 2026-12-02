/**
 * A local Postgres for development: `npm run db:dev`.
 *
 * Runs a real Postgres server from the embedded-postgres package (no Docker or
 * system install needed) with its files in .data/postgres. Leave it running in
 * its own terminal while you work; Ctrl+C stops it. Production uses the hosted
 * database named by DATABASE_URL instead.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const PORT = Number(process.env.LOCAL_DB_PORT ?? 54329);
const USER = "amc";
const PASSWORD = "amc_local_only";
const DATABASE = "aaliya";
const directory = join(process.cwd(), ".data", "postgres");

async function main() {
  mkdirSync(join(process.cwd(), ".data"), { recursive: true });
  const fresh = !existsSync(join(directory, "PG_VERSION"));
  const server = new EmbeddedPostgres({
    databaseDir: directory,
    user: USER,
    password: PASSWORD,
    port: PORT,
    persistent: true,
    onLog: () => {},
    onError: (message) => {
      const text = String(message);
      if (/error|fatal/i.test(text)) console.error(text.trim());
    },
  });

  if (fresh) await server.initialise();
  await server.start();
  if (fresh) await server.createDatabase(DATABASE);

  console.log(`Local Postgres is running on port ${PORT}.`);
  console.log(`DATABASE_URL=postgres://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`);
  console.log("Press Ctrl+C to stop.");

  const stop = async () => {
    await server.stop().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  // keep the process alive
  setInterval(() => {}, 1 << 30);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
