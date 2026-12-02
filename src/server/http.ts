/**
 * Shared pieces of every API route: one response shape, one way to fail,
 * one way to read and validate a request body.
 *
 *   success  { ok: true,  data, meta? }
 *   failure  { ok: false, error: { code, message, fields? } }
 */
import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodType } from "zod";
import { MissingSecretError, keyedHash } from "./crypto";
import { DatabaseNotConfiguredError } from "./db/client";
import { describeError, errorCode, isDatabaseUnreachable } from "./errors";

const NO_STORE = { "Cache-Control": "no-store" };

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
    public headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) => new HttpError(400, "bad_request", message, fields);
export const invalid = (message: string, fields?: Record<string, string>) => new HttpError(422, "invalid", message, fields);
export const unauthorized = (message = "Please sign in.") => new HttpError(401, "unauthorized", message);
export const forbidden = (message = "You are not allowed to do that.") => new HttpError(403, "forbidden", message);
export const notFound = (message = "Not found.") => new HttpError(404, "not_found", message);
export const conflict = (message: string, fields?: Record<string, string>) => new HttpError(409, "conflict", message, fields);
export const tooMany = (retryAfterSeconds: number, message = "Too many attempts. Please wait and try again.") =>
  new HttpError(429, "rate_limited", message, undefined, { "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))) });

export function ok<T>(data: T, init?: { status?: number; meta?: Record<string, unknown>; headers?: Record<string, string> }) {
  return NextResponse.json(
    { ok: true, data, ...(init?.meta ? { meta: init.meta } : {}) },
    { status: init?.status ?? 200, headers: { ...NO_STORE, ...init?.headers } },
  );
}

/** Turns anything thrown inside a route into the standard failure response, without leaking internals. */
export function failure(error: unknown) {
  // The framework's own signals (for example "this route reads the request, so it cannot
  // be prepared ahead of time") are not failures: hand them straight back to it.
  unstable_rethrow(error);
  if (error instanceof HttpError) {
    return NextResponse.json(
      { ok: false, error: { code: error.code, message: error.message, ...(error.fields ? { fields: error.fields } : {}) } },
      { status: error.status, headers: { ...NO_STORE, ...error.headers } },
    );
  }
  if (error instanceof DatabaseNotConfiguredError) {
    return NextResponse.json(
      { ok: false, error: { code: "not_configured", message: "The database is not connected yet. Set DATABASE_URL and deploy again." } },
      { status: 503, headers: NO_STORE },
    );
  }
  if (error instanceof MissingSecretError) {
    return NextResponse.json({ ok: false, error: { code: "not_configured", message: error.message } }, { status: 503, headers: NO_STORE });
  }
  // Unique-constraint violations reach here only when a race beat the explicit check.
  if (errorCode(error) === "23505") {
    return NextResponse.json({ ok: false, error: { code: "conflict", message: "That value is already in use." } }, { status: 409, headers: NO_STORE });
  }
  // The database is down or out of reach: say so, and let the caller try again later.
  if (isDatabaseUnreachable(error)) {
    console.error("[api] database unreachable:", describeError(error));
    return NextResponse.json(
      { ok: false, error: { code: "unavailable", message: "The database cannot be reached right now. Please try again in a moment." } },
      { status: 503, headers: { ...NO_STORE, "Retry-After": "30" } },
    );
  }
  console.error("[api] unexpected error:", describeError(error));
  return NextResponse.json(
    { ok: false, error: { code: "server_error", message: "Something went wrong on our side. Please try again." } },
    { status: 500, headers: NO_STORE },
  );
}

const MAX_JSON_BYTES = 1_000_000;

/** Reads a JSON body (at most 1 MB) and checks it against a schema. Throws 400 or 422 with per-field messages. */
export async function readJson<T>(request: NextRequest | Request, schema: ZodType<T>): Promise<T> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_JSON_BYTES) throw new HttpError(413, "too_large", "That request is too large.");
  let text: string;
  try {
    text = await request.text();
  } catch {
    throw badRequest("The request could not be read.");
  }
  if (text.length > MAX_JSON_BYTES) throw new HttpError(413, "too_large", "That request is too large.");
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw badRequest("The request is not valid JSON.");
  }
  return parse(schema, body);
}

export function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    if (!fields[key]) fields[key] = issue.message;
  }
  throw invalid("Please check the highlighted fields.", fields);
}

/**
 * Requests that change something must come from this site's own pages. Browsers send
 * `Origin` on every such request, so a page on another site cannot use a signed-in
 * administrator's cookie. (The cookie is also SameSite=Lax, which blocks the same thing.)
 */
export function assertSameOrigin(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (!origin) {
    // No Origin: not a browser form or script. Refuse only if the browser itself says it is cross-site.
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") throw forbidden("Cross-site requests are not allowed.");
    return;
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw forbidden("Cross-site requests are not allowed.");
  }
  if (originHost !== host) throw forbidden("Cross-site requests are not allowed.");
}

/** The caller's address, hashed, for rate limiting. The address itself is never stored. */
export function clientKey(request: NextRequest | Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = forwarded || request.headers.get("x-real-ip") || "unknown";
  return keyedHash(address).slice(0, 32);
}

export function isHttps(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  return forwarded ? forwarded.split(",")[0].trim() === "https" : request.nextUrl.protocol === "https:";
}

type RouteContext = { params: Promise<Record<string, string | string[] | undefined>> };

/** Wraps a route so that anything it throws becomes a proper response. */
export function route(handler: (request: NextRequest, context: RouteContext) => Promise<Response>) {
  return async (request: NextRequest, context: RouteContext) => {
    try {
      assertSameOrigin(request);
      return await handler(request, context);
    } catch (error) {
      return failure(error);
    }
  };
}
