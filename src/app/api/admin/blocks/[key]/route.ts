/**
 *   GET /api/admin/blocks/<key>   one of the single documents (therapist, about, values, reasons, approach, vision, mindful_notes)
 *   PUT /api/admin/blocks/<key>   replace it
 */
import { z } from "zod";
import { adminRoute, param } from "@/server/admin-route";
import { audit } from "@/server/audit";
import { TAGS } from "@/server/cache-tags";
import { BLOCKS, isBlockKey } from "@/server/content/blocks";
import { readBlock } from "@/server/content/queries";
import { getDb, schema } from "@/server/db/client";
import { notFound, ok, parse, readJson } from "@/server/http";
import { invalidate } from "@/server/invalidate";

export const GET = adminRoute(async ({ params }) => {
  const key = param(params.key);
  if (!isBlockKey(key)) throw notFound();
  return ok((await readBlock(key)) ?? BLOCKS[key].fallback);
});

export const PUT = adminRoute(async ({ request, session, params }) => {
  const key = param(params.key);
  if (!isBlockKey(key)) throw notFound();
  const value = parse(BLOCKS[key].schema as z.ZodType<unknown>, await readJson(request, z.unknown()));
  await getDb()
    .insert(schema.contentBlocks)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.contentBlocks.key, set: { value, updatedAt: new Date() } });
  await audit(session.user.id, "updated", BLOCKS[key].label, key);
  invalidate([TAGS.blocks]);
  return ok(value);
});
