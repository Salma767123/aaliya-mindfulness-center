/**
 * Administrator sessions.
 *
 * Signing in creates a random 256-bit token. The browser keeps it in an
 * HttpOnly cookie; the database keeps only its SHA-256, so a copy of the
 * database cannot be used to sign in. Every admin API call looks the session
 * up again, which is what makes signing out and deactivating an account
 * take effect at once.
 */
import "server-only";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import type { NextRequest, NextResponse } from "next/server";
import { randomToken, sha256 } from "../crypto";
import { getDb, schema } from "../db/client";
import { isHttps, unauthorized } from "../http";

const { adminSessions, adminUsers } = schema;

const COOKIE = "amc_admin";
/** On HTTPS the name carries the __Host- prefix: the browser then refuses it unless it is Secure, host-only and for the whole site. */
const SECURE_COOKIE = "__Host-amc_admin";

const DAY = 24 * 60 * 60 * 1000;
/** A session ends after this long without use ... */
const IDLE_MS = 7 * DAY;
/** ... and never lasts longer than this, however much it is used. */
const ABSOLUTE_MS = 30 * DAY;
/** How often an active session's expiry is pushed forward. */
const TOUCH_MS = 60 * 60 * 1000;

export const SESSION_COOKIE_NAMES = [SECURE_COOKIE, COOKIE];

export type AdminUser = { id: string; email: string; name: string };
export type Session = { id: string; tokenHash: string; user: AdminUser };

export async function startSession(userId: string, userAgent: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + IDLE_MS);
  await getDb()
    .insert(adminSessions)
    .values({ tokenHash: sha256(token), userId, expiresAt, userAgent: userAgent.slice(0, 300) });
  return { token, expiresAt };
}

export function setSessionCookie(response: NextResponse, request: NextRequest, token: string, expiresAt: Date) {
  const secure = isHttps(request);
  response.cookies.set(secure ? SECURE_COOKIE : COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse, request: NextRequest) {
  const secure = isHttps(request);
  for (const name of SESSION_COOKIE_NAMES) {
    response.cookies.set(name, "", { httpOnly: true, secure: name === SECURE_COOKIE ? true : secure, sameSite: "lax", path: "/", maxAge: 0 });
  }
}

function tokenFrom(request: NextRequest): string | null {
  for (const name of SESSION_COOKIE_NAMES) {
    const value = request.cookies.get(name)?.value;
    if (value && value.length >= 32 && value.length <= 128) return value;
  }
  return null;
}

/** The signed-in administrator for this request, or null. */
export async function readSession(request: NextRequest): Promise<Session | null> {
  const token = tokenFrom(request);
  if (!token) return null;
  const tokenHash = sha256(token);
  const db = getDb();
  const [row] = await db
    .select({
      id: adminSessions.id,
      createdAt: adminSessions.createdAt,
      lastSeenAt: adminSessions.lastSeenAt,
      userId: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(and(eq(adminSessions.tokenHash, tokenHash), gt(adminSessions.expiresAt, new Date()), eq(adminUsers.isActive, true)))
    .limit(1);
  if (!row) return null;

  const now = Date.now();
  if (now - row.createdAt.getTime() > ABSOLUTE_MS) {
    await db.delete(adminSessions).where(eq(adminSessions.id, row.id));
    return null;
  }
  if (now - row.lastSeenAt.getTime() > TOUCH_MS) {
    const expiresAt = new Date(Math.min(now + IDLE_MS, row.createdAt.getTime() + ABSOLUTE_MS));
    await db.update(adminSessions).set({ lastSeenAt: new Date(now), expiresAt }).where(eq(adminSessions.id, row.id));
  }
  return { id: row.id, tokenHash, user: { id: row.userId, email: row.email, name: row.name } };
}

/** For admin API routes: the session, or a 401. */
export async function requireAdmin(request: NextRequest): Promise<Session> {
  const session = await readSession(request);
  if (!session) throw unauthorized();
  return session;
}

export async function endSession(sessionId: string): Promise<void> {
  await getDb().delete(adminSessions).where(eq(adminSessions.id, sessionId));
}

/** Signs the account out everywhere, optionally keeping the session that asked. */
export async function endOtherSessions(userId: string, keepSessionId?: string): Promise<void> {
  await getDb()
    .delete(adminSessions)
    .where(keepSessionId ? and(eq(adminSessions.userId, userId), ne(adminSessions.id, keepSessionId)) : eq(adminSessions.userId, userId));
}

/** Housekeeping: removes sessions that have expired. */
export async function sweepSessions(): Promise<void> {
  await getDb().delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
}
