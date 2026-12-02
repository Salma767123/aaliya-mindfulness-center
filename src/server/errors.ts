/**
 * Reading errors safely.
 *
 * Drizzle wraps the driver's error in one whose message is the SQL followed by its
 * parameters, and the parameters can be what a visitor typed, an email address or a
 * password hash. Nothing here ever passes parameters on: logs get the statement and
 * the driver's own reason only.
 */

type Link = { name?: string; message?: string; code?: unknown; cause?: unknown; errors?: unknown };

/** The error, then whatever caused it, then what caused that (and every attempt of a grouped connection error). */
function chain(error: unknown): Link[] {
  const found: Link[] = [];
  const queue: unknown[] = [error];
  while (queue.length && found.length < 12) {
    const next = queue.shift();
    if (typeof next !== "object" || next === null) continue;
    const link = next as Link;
    found.push(link);
    if (link.cause) queue.push(link.cause);
    if (Array.isArray(link.errors)) queue.push(...link.errors);
  }
  return found;
}

/** The first error code in the chain: a Postgres SQLSTATE such as 23505, or a network code such as ECONNREFUSED. */
export function errorCode(error: unknown): string | undefined {
  for (const link of chain(error)) if (typeof link.code === "string" && link.code) return link.code;
  return undefined;
}

const NETWORK_CODES = new Set(["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "ETIMEDOUT", "EAI_AGAIN", "EPIPE", "EHOSTUNREACH", "ENETUNREACH"]);
// 57P01-03: the server is shutting down or starting up. 53300: no connection slots left.
const SERVER_CODES = new Set(["57P01", "57P02", "57P03", "53300"]);

/** True when the database could not be reached at all, as opposed to a query it refused. */
export function isDatabaseUnreachable(error: unknown): boolean {
  return chain(error).some((link) => {
    const code = typeof link.code === "string" ? link.code : "";
    // class 08 is "connection exception"
    if (NETWORK_CODES.has(code) || SERVER_CODES.has(code) || /^08/.test(code)) return true;
    return /connection terminated|timeout exceeded when trying to connect|connection timeout/i.test(link.message ?? "");
  });
}

function oneLine(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

/** One line for the server log: what failed and why, never the values that were sent. */
export function describeError(error: unknown): string {
  const links = chain(error);
  if (!links.length) return "unknown";
  return links
    .slice(0, 3)
    .map((link) => {
      const message = link.message ?? "";
      const code = typeof link.code === "string" && link.code ? ` [${link.code}]` : "";
      // "Failed query: <sql>\nparams: <values>": keep the statement, drop the values
      const text = message.startsWith("Failed query:") ? oneLine(message.split("\nparams:")[0], 160) : oneLine(message, 160);
      return `${link.name ?? "Error"}${code}: ${text || "no message"}`;
    })
    .join(" <- ");
}
