/** GET /api/admin/seo  the search-engine details of the six fixed pages. */
import { PAGE_KEYS, PAGE_LABELS, defaultSeo } from "@/content/defaults";
import { adminRoute } from "@/server/admin-route";
import { readPageSeo } from "@/server/content/queries";
import { ok } from "@/server/http";

export const GET = adminRoute(async () => {
  const pages = await Promise.all(PAGE_KEYS.map(async (key) => ({ key, label: PAGE_LABELS[key], ...((await readPageSeo(key)) ?? defaultSeo[key]) })));
  return ok(pages);
});
