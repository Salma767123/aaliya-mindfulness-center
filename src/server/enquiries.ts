/**
 * Enquiries from the public contact form: checking, saving, and telling the center.
 * Saving always comes first. The notification email is sent afterwards, and if it
 * fails the enquiry is still there in the admin panel with the failure noted on it.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { readSiteSettings } from "./content/queries";
import { mergeSite } from "./content/site";
import { getDb, schema } from "./db/client";
import { emailLayout, escapeHtml, isSmtpConfigured, loadSmtp, sendMail } from "./mail";

/** Text typed by a visitor: trimmed, with control characters and markup brackets taken out. */
const clean = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((value) =>
      value
        // control characters other than tab and new line
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
        .replace(/[<>]/g, "")
        .replace(/\r\n/g, "\n")
        .trim(),
    )
    .refine((value) => value.length <= max, `Please keep this under ${max} characters.`);

export const enquirySchema = z.object({
  name: clean(120).refine((value) => value.length >= 2, "Please tell us your name."),
  phone: clean(30).refine((value) => value.replace(/\D/g, "").length >= 10 && /^[\d\s()+.-]+$/.test(value), "Please enter a phone number we can reach you on."),
  email: clean(254).refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "That email address does not look right."),
  service: clean(120),
  preferredDate: clean(10).refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Please choose a date."),
  message: clean(3000).refine((value) => value.length >= 10, "A sentence or two helps us prepare."),
  consent: z.literal(true, { error: "Please confirm so that we can contact you." }),
  /** A field people never see. Only an automated form-filler puts something in it. */
  website: z.string().max(200).optional(),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

export async function saveEnquiry(input: EnquiryInput): Promise<string> {
  const [row] = await getDb()
    .insert(schema.enquiries)
    .values({
      name: input.name,
      email: input.email.toLowerCase(),
      phone: input.phone,
      subject: input.service,
      preferredDate: input.preferredDate,
      message: input.message,
      consent: true,
    })
    .returning({ id: schema.enquiries.id });
  return row.id;
}

/** Emails the center about a new enquiry and records how that went. Never throws. */
export async function notifyEnquiry(id: string): Promise<void> {
  const db = getDb();
  const mark = (emailStatus: "sent" | "failed" | "not_configured") =>
    db.update(schema.enquiries).set({ emailStatus }).where(eq(schema.enquiries.id, id));
  try {
    const smtp = await loadSmtp();
    if (!isSmtpConfigured(smtp) || !smtp.notifyEmail) {
      await mark("not_configured");
      return;
    }
    const [enquiry] = await db.select().from(schema.enquiries).where(eq(schema.enquiries.id, id)).limit(1);
    if (!enquiry) return;
    const site = mergeSite(await readSiteSettings());
    const link = `${site.url}/admin/enquiries/view?id=${enquiry.id}`;
    const lines: Array<[string, string]> = [
      ["Name", enquiry.name],
      ["Phone", enquiry.phone],
      ["Email", enquiry.email || "Not given"],
      ["About", enquiry.subject || "Not sure yet"],
      ["Preferred date", enquiry.preferredDate || "Not given"],
    ];
    const result = await sendMail(
      {
        to: smtp.notifyEmail,
        subject: `New enquiry from ${enquiry.name}`,
        replyTo: enquiry.email || undefined,
        text: `${lines.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\nMessage:\n${enquiry.message}\n\nOpen in the admin panel: ${link}`,
        html: emailLayout(
          "New enquiry from the website",
          `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.6;margin:0 0 16px">${lines
            .map(([label, value]) => `<tr><td style="padding:2px 16px 2px 0;color:#68746e;vertical-align:top">${escapeHtml(label)}</td><td style="padding:2px 0">${escapeHtml(value)}</td></tr>`)
            .join("")}</table>
<p style="margin:0 0 6px;font-size:13px;color:#68746e">Message</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;white-space:pre-wrap">${escapeHtml(enquiry.message)}</p>
<p style="margin:0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#0e6647;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px">Open in the admin panel</a></p>`,
          site.name,
        ),
      },
      smtp,
    );
    await mark(result.ok ? "sent" : "failed");
  } catch (error) {
    console.error("[enquiry] notification failed:", error instanceof Error ? error.name : "unknown");
    await mark("failed").catch(() => {});
  }
}
