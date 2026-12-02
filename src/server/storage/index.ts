/**
 * Where uploaded files are kept.
 *
 * - With BLOB_READ_WRITE_TOKEN set (production on Vercel) files go to Vercel Blob,
 *   which serves them from its own CDN address.
 * - Without it (local development) files go to .data/uploads on this machine and
 *   are served by the /media route.
 *
 * The database only ever holds the file's address and a few facts about it.
 */
import "server-only";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, join, normalize, sep } from "node:path";
import { del, head, put } from "@vercel/blob";
import { env } from "../env";
import { HttpError } from "../http";

export type Stored = { url: string; storageKey: string; storage: "local" | "blob" };

export const LOCAL_UPLOAD_DIR = join(process.cwd(), ".data", "uploads");
export const LOCAL_URL_PREFIX = "/media/";

export function storageMode(): "blob" | "local" | "unavailable" {
  if (env.blobToken) return "blob";
  // A serverless host has no disk of its own to keep files on.
  return env.isVercel ? "unavailable" : "local";
}

export function assertStorage(): "blob" | "local" {
  const mode = storageMode();
  if (mode === "unavailable") {
    throw new HttpError(503, "not_configured", "File storage is not connected yet. Add a Blob store to the project in Vercel, then deploy again.");
  }
  return mode;
}

/** The path of a local upload on disk. Refuses anything that would leave the uploads folder. */
export function localPath(storageKey: string): string {
  const path = normalize(join(LOCAL_UPLOAD_DIR, storageKey));
  if (!path.startsWith(LOCAL_UPLOAD_DIR + sep)) throw new HttpError(400, "bad_request", "That file path is not valid.");
  return path;
}

export async function putFile(storageKey: string, data: Buffer, contentType: string): Promise<Stored> {
  if (assertStorage() === "blob") {
    const blob = await put(storageKey, data, { access: "public", contentType, addRandomSuffix: false, token: env.blobToken });
    return { url: blob.url, storageKey: blob.pathname, storage: "blob" };
  }
  const path = localPath(storageKey);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
  return { url: `${LOCAL_URL_PREFIX}${storageKey}`, storageKey, storage: "local" };
}

export async function removeFile(storage: "local" | "blob", storageKey: string, url: string): Promise<void> {
  try {
    if (storage === "blob") {
      if (env.blobToken) await del(url, { token: env.blobToken });
    } else {
      await unlink(localPath(storageKey));
    }
  } catch (error) {
    // The record is removed either way; a file that is already gone is not a failure.
    console.error("[storage] could not remove file:", error instanceof Error ? error.name : "unknown");
  }
}

/** Facts about a file the browser uploaded straight to Blob, checked with the store itself. */
export async function inspectBlob(url: string): Promise<{ url: string; pathname: string; contentType: string; size: number } | null> {
  if (!env.blobToken) return null;
  try {
    const blob = await head(url, { token: env.blobToken });
    return { url: blob.url, pathname: blob.pathname, contentType: blob.contentType, size: blob.size };
  } catch {
    return null;
  }
}
