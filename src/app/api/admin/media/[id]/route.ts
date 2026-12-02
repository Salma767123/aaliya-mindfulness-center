/**
 *   PATCH  /api/admin/media/<id>            change the description (alt text)
 *   DELETE /api/admin/media/<id>?force=1    delete the file; refused while a page still uses it, unless forced
 */
import { eq } from "drizzle-orm";
import { z } from "zod";
import { adminRoute, param } from "@/server/admin-route";
import { audit } from "@/server/audit";
import { getDb, schema } from "@/server/db/client";
import { conflict, notFound, ok, readJson } from "@/server/http";
import { findUsage, getMedia } from "@/server/media";
import { removeFile } from "@/server/storage";

async function find(id: string) {
  if (!z.uuid().safeParse(id).success) throw notFound();
  const row = await getMedia(id);
  if (!row) throw notFound();
  return row;
}

export const PATCH = adminRoute(async ({ request, session, params }) => {
  const row = await find(param(params.id));
  const body = await readJson(request, z.object({ alt: z.string().trim().max(300) }));
  const [updated] = await getDb().update(schema.media).set({ alt: body.alt }).where(eq(schema.media.id, row.id)).returning();
  await audit(session.user.id, "updated", "media", row.id);
  return ok(updated);
});

export const DELETE = adminRoute(async ({ request, session, params }) => {
  const row = await find(param(params.id));
  const force = request.nextUrl.searchParams.get("force") === "1";
  if (!force) {
    const usedBy = await findUsage(row.url);
    if (usedBy.length) throw conflict(`This file is still used by ${usedBy.join(", ")}. Replace it there first, or delete it anyway.`);
  }
  await getDb().delete(schema.media).where(eq(schema.media.id, row.id));
  await removeFile(row.storage, row.storageKey, row.url);
  await audit(session.user.id, "deleted", "media", row.id, row.kind);
  return ok({ deleted: true });
});
