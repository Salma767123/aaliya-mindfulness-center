/**
 * POST /api/admin/media/register  { url, originalName }
 *
 * Records a video the browser uploaded straight to Blob storage. The address is
 * checked with the store itself, so only files that are really in this project's
 * storage, and really are videos, can be added to the library.
 */
import { z } from "zod";
import { adminRoute } from "@/server/admin-route";
import { audit } from "@/server/audit";
import { getDb, schema } from "@/server/db/client";
import { invalid, ok, readJson } from "@/server/http";
import { VIDEO_TYPES, storageKeyFor } from "@/server/media";
import { inspectBlob, storageMode } from "@/server/storage";

export const GET = adminRoute(async () => {
  // tells the uploader which way to send a video, and where to put it
  return ok({ storage: storageMode(), pathname: storageKeyFor("videos", "video", "mp4").replace(/\/[^/]+$/, "") });
});

export const POST = adminRoute(async ({ request, session }) => {
  const body = await readJson(request, z.object({ url: z.string().url().max(2048), originalName: z.string().max(200).default("") }));
  const blob = await inspectBlob(body.url);
  if (!blob || !(blob.contentType in VIDEO_TYPES) || !blob.pathname.startsWith("videos/")) {
    throw invalid("That upload could not be found in the site's storage.", { file: "Upload not found." });
  }
  const [row] = await getDb()
    .insert(schema.media)
    .values({
      url: blob.url,
      storageKey: blob.pathname,
      storage: "blob",
      kind: "video",
      mime: blob.contentType,
      size: blob.size,
      originalName: body.originalName,
      uploadedBy: session.user.id,
    })
    .onConflictDoNothing()
    .returning();
  await audit(session.user.id, "uploaded", "media", row?.id ?? "", "video");
  return ok(row ?? { url: blob.url }, { status: 201 });
});
