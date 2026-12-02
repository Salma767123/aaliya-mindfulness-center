/**
 *   GET  /api/admin/<resource>?q=&status=&page=&pageSize=&sort=   list, with search, filters and paging
 *   POST /api/admin/<resource>                                    create
 *
 * <resource> is one of: services, gallery-images, videos, posts, post-categories, portfolio, testimonials, enquiries.
 */
import { z } from "zod";
import { adminRoute, param } from "@/server/admin-route";
import { ok, readJson } from "@/server/http";
import { createRow, listRows, resourceOf } from "@/server/resource-handlers";

export const GET = adminRoute(async ({ request, params }) => {
  const resource = resourceOf(param(params.resource));
  const page = await listRows(resource, request.nextUrl.searchParams);
  return ok(page.rows, { meta: { total: page.total, page: page.page, pageSize: page.pageSize } });
});

export const POST = adminRoute(async ({ request, session, params }) => {
  const resource = resourceOf(param(params.resource));
  const body = await readJson(request, z.unknown());
  return ok(await createRow(resource, body, session.user.id), { status: 201 });
});
