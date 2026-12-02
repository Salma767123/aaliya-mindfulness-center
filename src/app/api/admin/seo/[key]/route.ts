/** PUT /api/admin/seo/<page>  save the search-engine details of one fixed page. */
import { z } from "zod";
import { PAGE_KEYS } from "@/content/defaults";
import { adminRoute, param } from "@/server/admin-route";
import { audit } from "@/server/audit";
import { TAGS } from "@/server/cache-tags";
import { getDb, schema } from "@/server/db/client";
import { notFound, ok, readJson } from "@/server/http";
import { invalidate } from "@/server/invalidate";
import { imageSchema, text } from "@/server/resources";
import type { PageKey } from "@/types/content";

const seoSchema = z.object({
  // Room for the text the website starts with (the home page's is the longest).
  // The form's counters show the lengths search engines display in full.
  title: text(120),
  description: text(320),
  keywords: text(300),
  // a path on this site ("/about") or a full address
  canonical: z
    .string()
    .trim()
    .max(300)
    .refine((value) => value === "" || /^\/[^\s]*$/.test(value) || /^https:\/\/[^\s]+$/.test(value), "Use a path such as /about, or a full https:// address."),
  ogTitle: text(90),
  ogDescription: text(200),
  ogImage: imageSchema,
  noIndex: z.boolean(),
});

export const PUT = adminRoute(async ({ request, session, params }) => {
  const key = param(params.key) as PageKey;
  if (!PAGE_KEYS.includes(key)) throw notFound();
  const value = await readJson(request, seoSchema);
  await getDb()
    .insert(schema.seoPages)
    .values({ key, ...value })
    .onConflictDoUpdate({ target: schema.seoPages.key, set: { ...value, updatedAt: new Date() } });
  await audit(session.user.id, "updated", "page SEO", key);
  invalidate([TAGS.seo]);
  return ok({ key, ...value });
});
