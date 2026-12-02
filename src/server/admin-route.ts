import "server-only";
import type { NextRequest } from "next/server";
import { requireAdmin, type Session } from "./auth/session";
import { route } from "./http";

type AdminContext = { request: NextRequest; session: Session; params: Record<string, string | string[] | undefined> };

/**
 * An API route only a signed-in administrator can call. The session is checked
 * against the database on every request, before the handler runs.
 */
export function adminRoute(handler: (context: AdminContext) => Promise<Response>) {
  return route(async (request, context) => {
    const session = await requireAdmin(request);
    return handler({ request, session, params: await context.params });
  });
}

export function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
