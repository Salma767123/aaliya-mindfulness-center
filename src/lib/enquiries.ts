import type { Enquiry } from "@/types/content";

export type EnquiryResult =
  | { ok: true; delivered: boolean }
  | { ok: false; error: string; fields?: Partial<Record<keyof Enquiry, string>> };

/**
 * Sends an appointment enquiry to the site's own API (POST /api/enquiries), which
 * checks it again, saves it for the admin panel and emails the center.
 *
 * `delivered: false` means the site could not save the request (no database is
 * connected yet, or it cannot be reached): the form says so and asks the visitor
 * to phone instead, so no one is left believing a message was received.
 */
export async function submitEnquiry(enquiry: Enquiry & { website?: string }): Promise<EnquiryResult> {
  try {
    const response = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(enquiry),
    });
    if (response.ok) return { ok: true, delivered: true };
    if (response.status === 503) {
      // read the answer to its end so the browser can close the request
      await response.text().catch(() => "");
      return { ok: true, delivered: false };
    }

    const body = (await response.json().catch(() => null)) as { error?: { message?: string; fields?: Record<string, string> } } | null;
    return {
      ok: false,
      error: body?.error?.message ?? "We could not send your enquiry. Please try again or call us.",
      fields: body?.error?.fields as Partial<Record<keyof Enquiry, string>> | undefined,
    };
  } catch {
    return { ok: false, error: "We could not reach the server. Please check your connection or call us." };
  }
}
