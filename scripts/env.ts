/**
 * Loads .env.local and .env for the scripts in this folder. (Next.js loads them
 * by itself for the app; a plain script has to ask.) On a host such as Vercel
 * the variables are already in the environment and no file exists.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

for (const name of [".env.local", ".env"]) {
  const file = join(process.cwd(), name);
  if (existsSync(file)) {
    try {
      process.loadEnvFile(file);
    } catch {
      // an unreadable file is the same as no file
    }
  }
}
