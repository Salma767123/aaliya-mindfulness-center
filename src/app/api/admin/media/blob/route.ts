/**
 * POST /api/admin/media/blob
 *
 * Large videos cannot pass through a serverless function, so on Vercel the browser
 * uploads them straight to Blob storage. This route hands out the short-lived
 * permission for one such upload, to a signed-in administrator only, and limits
 * what may be sent (video files, up to 300 MB, under /videos).
 */
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { adminRoute } from "@/server/admin-route";
import { env } from "@/server/env";
import { HttpError, forbidden } from "@/server/http";
import { VIDEO_LIMIT_BYTES, VIDEO_TYPES } from "@/server/media";

export const POST = adminRoute(async ({ request }) => {
  if (!env.blobToken) throw new HttpError(503, "not_configured", "File storage is not connected yet.");
  const body = (await request.json()) as HandleUploadBody;
  const result = await handleUpload({
    body,
    request,
    token: env.blobToken,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^videos\/\d{4}\/\d{2}\/[a-z0-9-]+\.(mp4|webm|mov)$/.test(pathname)) throw forbidden("That upload path is not allowed.");
      return { allowedContentTypes: Object.keys(VIDEO_TYPES), maximumSizeInBytes: VIDEO_LIMIT_BYTES, addRandomSuffix: false };
    },
  });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
});
