/**
 *   GET    /api/admin/<resource>/<id>   one item
 *   PATCH  /api/admin/<resource>/<id>   change some of its fields (publish, feature, reorder, edit)
 *   DELETE /api/admin/<resource>/<id>   remove it
 */
import { z } from "zod";
import { adminRoute, param } from "@/server/admin-route";
import { ok, readJson } from "@/server/http";
import { deleteRow, getRow, resourceOf, updateRow } from "@/server/resource-handlers";

export const GET = adminRoute(async ({ params }) => {
  const resource = resourceOf(param(params.resource));
  return ok(await getRow(resource, param(params.id)));
});

export const PATCH = adminRoute(async ({ request, session, params }) => {
  const resource = resourceOf(param(params.resource));
  const body = await readJson(request, z.unknown());
  return ok(await updateRow(resource, param(params.id), body, session.user.id));
});

export const DELETE = adminRoute(async ({ session, params }) => {
  const resource = resourceOf(param(params.resource));
  await deleteRow(resource, param(params.id), session.user.id);
  return ok({ deleted: true });
});
