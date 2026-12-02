import "server-only";
import { revalidateTag } from "next/cache";
import { after } from "next/server";

/** How long after a change the cached content is dropped a second time. */
const SECOND_PASS_MS = 2500;

/**
 * Makes the public site pick up a change at once: the cached content with these
 * tags is dropped, and the next visit to a page that uses it reads the database again.
 *
 * A page that was already being rendered when the change was saved can finish a
 * moment later and be stored with the old content. A second pass, shortly after
 * the response has gone, catches that.
 */
export function invalidate(tags: readonly string[]) {
  const unique = [...new Set(tags)];
  if (!unique.length) return;
  for (const tag of unique) revalidateTag(tag, { expire: 0 });
  try {
    after(async () => {
      await new Promise((resolve) => setTimeout(resolve, SECOND_PASS_MS));
      for (const tag of unique) revalidateTag(tag, { expire: 0 });
    });
  } catch {
    // outside a request there is nothing to wait for
  }
}
