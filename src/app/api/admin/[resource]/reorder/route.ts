/** POST /api/admin/<resource>/reorder  { ids: [...] }  sets the display order to the order given. */
import { z } from "zod";
import { adminRoute, param } from "@/server/admin-route";
import { ok, readJson } from "@/server/http";
import { reorderRows, resourceOf } from "@/server/resource-handlers";

export const POST = adminRoute(async ({ request, session, params }) => {
  const resource = resourceOf(param(params.resource));
  await reorderRows(resource, await readJson(request, z.unknown()), session.user.id);
  return ok({ reordered: true });
});
