/**
 * Authentication API.
 *
 *   GET  /api/auth/me        the signed-in administrator
 *   GET  /api/auth/setup     whether the first administrator still has to be created
 *   POST /api/auth/setup     create the first administrator (needs ADMIN_SETUP_TOKEN)
 *   POST /api/auth/login     sign in
 *   POST /api/auth/logout    sign out
 *   POST /api/auth/password  change the password (signed in)
 *   POST /api/auth/profile   change the name or email (signed in)
 *   POST /api/auth/forgot    email a reset link
 *   POST /api/auth/reset     set a new password from a reset link
 */
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { audit } from "@/server/audit";
import { fakeVerify, hashPassword, needsRehash, passwordProblem, verifyPassword } from "@/server/auth/password";
import { consume, reset as resetLimit, sweep } from "@/server/auth/rate-limit";
import { clearSessionCookie, endOtherSessions, endSession, readSession, requireAdmin, setSessionCookie, startSession, sweepSessions } from "@/server/auth/session";
import { readSiteSettings } from "@/server/content/queries";
import { mergeSite } from "@/server/content/site";
import { randomToken, safeEqual, sha256 } from "@/server/crypto";
import { getDb, schema } from "@/server/db/client";
import { env } from "@/server/env";
import { HttpError, clientKey, conflict, forbidden, invalid, notFound, ok, readJson, route, tooMany, unauthorized } from "@/server/http";
import { emailLayout, escapeHtml, isSmtpConfigured, loadSmtp, sendMail } from "@/server/mail";

const { adminUsers, passwordResetTokens } = schema;

const email = z
  .string()
  .trim()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address.")
  .transform((value) => value.toLowerCase());
const password = z.string().min(1, "Enter your password.").max(200);
const name = z.string().trim().min(2, "Enter your name.").max(80);

const MINUTES = 60;
const badCredentials = () => new HttpError(401, "invalid_credentials", "The email or password is not correct.");

async function limit(key: string, attempts: number, windowSeconds: number, message?: string) {
  const result = await consume(key, attempts, windowSeconds);
  if (!result.allowed) throw tooMany(result.retryAfter, message);
}

function publicUser(user: { id: string; email: string; name: string }) {
  return { id: user.id, email: user.email, name: user.name };
}

/* ------------------------------------------------------------------ handlers */

async function me(request: NextRequest) {
  const session = await readSession(request);
  if (!session) throw unauthorized();
  return ok({ user: session.user });
}

async function setupStatus() {
  const [row] = await getDb().select({ count: sql<number>`count(*)::int` }).from(adminUsers);
  return ok({ needed: row.count === 0, tokenConfigured: env.setupToken.length > 0 });
}

async function setup(request: NextRequest) {
  await limit(`setup:${clientKey(request)}`, 10, 60 * MINUTES);
  const body = await readJson(request, z.object({ token: z.string().min(1, "Enter the setup code.").max(200), name, email, password }));

  if (!env.setupToken) throw new HttpError(503, "not_configured", "ADMIN_SETUP_TOKEN is not set on the server, so setup is switched off.");
  if (!safeEqual(body.token, env.setupToken)) throw forbidden("That setup code is not correct.");
  const problem = passwordProblem(body.password, body.email);
  if (problem) throw invalid("Please choose a stronger password.", { password: problem });

  const passwordHash = await hashPassword(body.password);
  const user = await getDb().transaction(async (tx) => {
    // one setup at a time, so two requests cannot both find the table empty
    await tx.execute(sql`select pg_advisory_xact_lock(727274)`);
    const [row] = await tx.select({ count: sql<number>`count(*)::int` }).from(adminUsers);
    if (row.count > 0) throw conflict("Setup has already been completed. Please sign in.");
    const [created] = await tx.insert(adminUsers).values({ email: body.email, name: body.name, passwordHash }).returning();
    return created;
  });

  await audit(user.id, "setup", "admin", user.id, "First administrator created");
  const { token, expiresAt } = await startSession(user.id, request.headers.get("user-agent") ?? "");
  const response = ok({ user: publicUser(user) }, { status: 201 });
  setSessionCookie(response, request, token, expiresAt);
  return response;
}

async function login(request: NextRequest) {
  const body = await readJson(request, z.object({ email, password }));
  const caller = clientKey(request);
  const pairKey = `login:${caller}:${sha256(body.email).slice(0, 16)}`;
  const message = "Too many sign-in attempts. Please wait a few minutes and try again.";
  await limit(`login-ip:${caller}`, 30, 15 * MINUTES, message);
  await limit(pairKey, 6, 15 * MINUTES, message);

  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, body.email)).limit(1);
  if (!user || !user.isActive) {
    await fakeVerify(body.password);
    throw badCredentials();
  }
  if (!(await verifyPassword(body.password, user.passwordHash))) {
    await audit(user.id, "sign_in_failed", "admin", user.id);
    throw badCredentials();
  }

  await resetLimit(pairKey);
  const changes: Partial<typeof adminUsers.$inferInsert> = { lastLoginAt: new Date() };
  if (needsRehash(user.passwordHash)) changes.passwordHash = await hashPassword(body.password);
  await db.update(adminUsers).set(changes).where(eq(adminUsers.id, user.id));
  await audit(user.id, "sign_in", "admin", user.id);
  // a sign-in is a good moment for housekeeping; neither call may fail it
  void sweepSessions().catch(() => {});
  void sweep().catch(() => {});

  const { token, expiresAt } = await startSession(user.id, request.headers.get("user-agent") ?? "");
  const response = ok({ user: publicUser(user) });
  setSessionCookie(response, request, token, expiresAt);
  return response;
}

async function logout(request: NextRequest) {
  const session = await readSession(request);
  if (session) {
    await endSession(session.id);
    await audit(session.user.id, "sign_out", "admin", session.user.id);
  }
  const response = ok({ signedOut: true });
  clearSessionCookie(response, request);
  return response;
}

async function changePassword(request: NextRequest) {
  const session = await requireAdmin(request);
  await limit(`password:${session.user.id}`, 10, 15 * MINUTES);
  const body = await readJson(request, z.object({ currentPassword: password, newPassword: z.string().max(200) }));
  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, session.user.id)).limit(1);
  if (!user || !(await verifyPassword(body.currentPassword, user.passwordHash))) {
    throw invalid("Your current password is not correct.", { currentPassword: "This is not your current password." });
  }
  const problem = passwordProblem(body.newPassword, user.email);
  if (problem) throw invalid("Please choose a stronger password.", { newPassword: problem });
  if (body.newPassword === body.currentPassword) throw invalid("Choose a password you have not just used.", { newPassword: "This is your current password." });

  await db
    .update(adminUsers)
    .set({ passwordHash: await hashPassword(body.newPassword), passwordChangedAt: new Date(), updatedAt: new Date() })
    .where(eq(adminUsers.id, user.id));
  // every other device is signed out; this one stays
  await endOtherSessions(user.id, session.id);
  await audit(user.id, "password_changed", "admin", user.id);
  return ok({ changed: true });
}

async function updateProfile(request: NextRequest) {
  const session = await requireAdmin(request);
  const body = await readJson(request, z.object({ name, email, currentPassword: z.string().max(200).optional() }));
  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, session.user.id)).limit(1);
  if (!user) throw unauthorized();

  if (body.email !== user.email) {
    // the email is what you sign in with, so changing it needs the password again
    if (!body.currentPassword || !(await verifyPassword(body.currentPassword, user.passwordHash))) {
      throw invalid("Enter your current password to change the email address.", { currentPassword: "This is not your current password." });
    }
    const [taken] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, body.email)).limit(1);
    if (taken) throw conflict("That email address is already in use.", { email: "Already in use." });
  }
  const [updated] = await db
    .update(adminUsers)
    .set({ name: body.name, email: body.email, updatedAt: new Date() })
    .where(eq(adminUsers.id, user.id))
    .returning();
  await audit(user.id, "profile_updated", "admin", user.id);
  return ok({ user: publicUser(updated) });
}

async function forgot(request: NextRequest) {
  await limit(`forgot:${clientKey(request)}`, 5, 60 * MINUTES);
  const body = await readJson(request, z.object({ email }));
  const smtp = await loadSmtp();
  // Whether email is set up says nothing about any account, so it is safe to tell the visitor.
  if (!isSmtpConfigured(smtp)) return ok({ sent: false, reason: "email_not_configured" });

  const db = getDb();
  const [user] = await db.select().from(adminUsers).where(and(eq(adminUsers.email, body.email), eq(adminUsers.isActive, true))).limit(1);
  if (user) {
    const token = randomToken();
    await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
    await db.insert(passwordResetTokens).values({ userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) });
    const site = mergeSite(await readSiteSettings());
    const link = `${site.url}/admin/reset?token=${encodeURIComponent(token)}`;
    await sendMail(
      {
        to: user.email,
        subject: `Reset your ${site.name} admin password`,
        text: `Hello ${user.name},\n\nUse this link to choose a new password. It works once and expires in one hour.\n\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
        html: emailLayout(
          "Reset your password",
          `<p style="margin:0 0 16px;font-size:15px;line-height:1.6">Hello ${escapeHtml(user.name)},</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6">Use the button below to choose a new password. The link works once and expires in one hour.</p>
<p style="margin:0 0 20px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#0e6647;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px">Choose a new password</a></p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#68746e">If you did not ask for this, you can ignore this email.</p>`,
          site.name,
        ),
      },
      smtp,
    );
    await audit(user.id, "password_reset_requested", "admin", user.id);
  }
  // the same answer whether or not the account exists
  return ok({ sent: true });
}

async function resetPassword(request: NextRequest) {
  await limit(`reset:${clientKey(request)}`, 10, 60 * MINUTES);
  const body = await readJson(request, z.object({ token: z.string().min(20).max(200), password: z.string().max(200) }));
  const db = getDb();
  const [found] = await db
    .select({ id: passwordResetTokens.id, userId: passwordResetTokens.userId, email: adminUsers.email })
    .from(passwordResetTokens)
    .innerJoin(adminUsers, eq(passwordResetTokens.userId, adminUsers.id))
    .where(and(eq(passwordResetTokens.tokenHash, sha256(body.token)), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, new Date()), eq(adminUsers.isActive, true)))
    .limit(1);
  if (!found) throw new HttpError(400, "invalid_token", "This reset link is not valid any more. Please ask for a new one.");

  const problem = passwordProblem(body.password, found.email);
  if (problem) throw invalid("Please choose a stronger password.", { password: problem });

  await db.update(adminUsers).set({ passwordHash: await hashPassword(body.password), passwordChangedAt: new Date(), updatedAt: new Date() }).where(eq(adminUsers.id, found.userId));
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, found.id));
  await endOtherSessions(found.userId);
  await audit(found.userId, "password_reset", "admin", found.userId);
  return ok({ reset: true });
}

/* ------------------------------------------------------------------ routing */

export const GET = route(async (request, { params }) => {
  const { action } = await params;
  if (action === "me") return me(request);
  if (action === "setup") return setupStatus();
  throw notFound();
});

export const POST = route(async (request, { params }) => {
  const { action } = await params;
  switch (action) {
    case "login":
      return login(request);
    case "logout":
      return logout(request);
    case "setup":
      return setup(request);
    case "password":
      return changePassword(request);
    case "profile":
      return updateProfile(request);
    case "forgot":
      return forgot(request);
    case "reset":
      return resetPassword(request);
    default:
      throw notFound();
  }
});

// keep the response type import in use for clarity of what these handlers return
export type AuthResponse = NextResponse;
