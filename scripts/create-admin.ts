/**
 * Creates an administrator, or resets one's password, from the command line:
 *
 *   npm run admin:create -- --email you@example.com --name "Your Name"
 *
 * The password is asked for and not shown. If the email already exists, only its
 * password is changed (and that account is signed out everywhere). This is the
 * way back in if a password is lost and email is not set up.
 */
import "./env";
import { createInterface } from "node:readline";
import { eq } from "drizzle-orm";
import { hashPassword, passwordProblem } from "../src/server/auth/password";
import { closeDb, getDb, schema } from "../src/server/db/client";

function argument(name: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? "" : (process.argv[index + 1] ?? "");
}

function ask(question: string, hidden = false): Promise<string> {
  const reader = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    if (hidden) {
      // echo nothing while the password is typed
      const output = process.stdout;
      const write = output.write.bind(output);
      process.stdout.write(question);
      (output as unknown as { write: (chunk: string) => boolean }).write = () => true;
      reader.question("", (answer) => {
        (output as unknown as { write: typeof write }).write = write;
        process.stdout.write("\n");
        reader.close();
        resolve(answer);
      });
    } else {
      reader.question(question, (answer) => {
        reader.close();
        resolve(answer);
      });
    }
  });
}

async function main() {
  const email = (argument("email") || (await ask("Email: "))).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That is not a valid email address.");

  const db = getDb();
  const [existing] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.email, email)).limit(1);
  const name = existing ? existing.name : (argument("name") || (await ask("Name: "))).trim();
  if (!existing && name.length < 2) throw new Error("Please give a name.");

  // ADMIN_PASSWORD lets a script supply it; otherwise it is typed, unseen.
  const password = process.env.ADMIN_PASSWORD ?? (await ask(existing ? "New password: " : "Password: ", true));
  const problem = passwordProblem(password, email);
  if (problem) throw new Error(problem);

  const passwordHash = await hashPassword(password);
  if (existing) {
    await db.update(schema.adminUsers).set({ passwordHash, passwordChangedAt: new Date(), isActive: true, updatedAt: new Date() }).where(eq(schema.adminUsers.id, existing.id));
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.userId, existing.id));
    console.log(`Password changed for ${email}. Any open sessions were signed out.`);
  } else {
    await db.insert(schema.adminUsers).values({ email, name, passwordHash });
    console.log(`Administrator ${email} created. Sign in at /admin/login.`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
