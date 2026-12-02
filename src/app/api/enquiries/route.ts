/**
 * POST /api/enquiries
 *
 * The public contact form posts here. The enquiry is checked and saved, the
 * visitor is told it arrived, and the notification email goes out afterwards.
 * There is no GET: enquiries can only be read through the admin API.
 */
import { after, type NextRequest } from "next/server";
import { consume } from "@/server/auth/rate-limit";
import { enquirySchema, notifyEnquiry, saveEnquiry } from "@/server/enquiries";
import { clientKey, failure, ok, readJson, tooMany } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const caller = clientKey(request);
    const hourly = await consume(`enquiry:${caller}`, 5, 60 * 60);
    if (!hourly.allowed) throw tooMany(hourly.retryAfter, "You have sent several requests already. Please call us, or try again later.");

    const input = await readJson(request, enquirySchema);
    // An automated form-filler: answer as if it worked, and keep nothing.
    if (input.website) return ok({ received: true });

    const id = await saveEnquiry(input);
    after(() => notifyEnquiry(id));
    return ok({ received: true }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
