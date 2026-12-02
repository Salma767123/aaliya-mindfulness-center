/**
 * Website settings.
 *
 *   GET  /api/admin/settings/site        general, contact, social and footer settings
 *   PUT  /api/admin/settings/site
 *   GET  /api/admin/settings/smtp        email delivery settings (the password is never returned)
 *   PUT  /api/admin/settings/smtp
 *   POST /api/admin/settings/smtp-test   check the connection and, optionally, send a test email
 */
import { z } from "zod";
import { adminRoute, param } from "@/server/admin-route";
import { audit } from "@/server/audit";
import { TAGS } from "@/server/cache-tags";
import { readSiteSettings } from "@/server/content/queries";
import { mergeSite } from "@/server/content/site";
import { encryptSecret } from "@/server/crypto";
import { getDb, schema } from "@/server/db/client";
import { env } from "@/server/env";
import { notFound, ok, readJson } from "@/server/http";
import { invalidate } from "@/server/invalidate";
import { emailLayout, escapeHtml, isSmtpConfigured, loadSmtp, saveSmtp, sendMail, verifySmtp, type SmtpSettings } from "@/server/mail";
import { imageSchema, linkSchema, required, stringList, text } from "@/server/resources";

const emailAddress = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email address.");

/* ------------------------------------------------------------------ site */

const siteSchema = z.object({
  name: required(80, "Enter the website name."),
  shortName: required(40),
  descriptor: text(60),
  tagline: text(120),
  description: text(400),
  preview: z.boolean(),
  phone: z.object({ display: required(30, "Enter the phone number.") }),
  whatsapp: z.object({
    number: z
      .string()
      .trim()
      .transform((value) => value.replace(/\D/g, ""))
      .refine((value) => value === "" || (value.length >= 8 && value.length <= 15), "Enter the full number with country code, digits only."),
    message: text(300),
  }),
  email: emailAddress,
  address: z.object({
    lines: stringList(5, 120),
    city: text(60),
    region: text(60),
    country: text(2),
    mapQuery: text(200),
    mapUrl: linkSchema,
  }),
  hours: z.object({ text: text(160), placeholder: z.boolean() }),
  socials: z.array(z.object({ label: required(30, "Name the network."), href: linkSchema.refine((value) => value !== "", "Enter the address.") })).max(8, "At most eight links."),
  vision: text(400),
  logo: imageSchema,
  favicon: imageSchema,
  footer: z.object({ description: text(300) }),
});

async function getSite() {
  const { url, ...site } = mergeSite(await readSiteSettings());
  return ok({ ...site, siteUrl: url });
}

async function putSite(request: Parameters<Parameters<typeof adminRoute>[0]>[0]["request"], adminId: string) {
  const body = await readJson(request, siteSchema);
  const digits = body.phone.display.replace(/[^\d+]/g, "");
  const value = {
    ...body,
    email: body.email || null,
    phone: { display: body.phone.display, href: `tel:${digits.startsWith("+") ? digits : `+${digits}`}` },
  };
  await getDb()
    .insert(schema.settings)
    .values({ key: "site", value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
  await audit(adminId, "updated", "website settings", "site");
  invalidate([TAGS.site]);
  return getSite();
}

/* ------------------------------------------------------------------ smtp */

const smtpSchema = z.object({
  host: z
    .string()
    .trim()
    .max(253)
    .refine((value) => value === "" || /^[a-z0-9.-]+$/i.test(value), "Enter the server name only, for example smtp.example.com."),
  port: z.number().int().min(1).max(65535),
  username: text(254),
  /** Left out: keep the saved password. A value: replace it. */
  password: z.string().max(500).optional(),
  clearPassword: z.boolean().optional(),
  encryption: z.enum(["ssl", "starttls", "none"]),
  fromEmail: emailAddress,
  fromName: text(80),
  notifyEmail: emailAddress,
});

/** What the admin panel may see: everything except the password itself. */
function describeSmtp(smtp: SmtpSettings) {
  return {
    host: smtp.host,
    port: smtp.port,
    username: smtp.username,
    encryption: smtp.encryption,
    fromEmail: smtp.fromEmail,
    fromName: smtp.fromName,
    notifyEmail: smtp.notifyEmail,
    hasPassword: smtp.passwordEncrypted.length > 0,
    configured: isSmtpConfigured(smtp),
    lastTest: smtp.lastTest ?? null,
    canStoreSecrets: env.appSecret.length >= 32,
  };
}

async function putSmtp(request: Parameters<Parameters<typeof adminRoute>[0]>[0]["request"], adminId: string) {
  const body = await readJson(request, smtpSchema);
  const current = await loadSmtp();
  let passwordEncrypted = current.passwordEncrypted;
  if (body.clearPassword) passwordEncrypted = "";
  else if (body.password) passwordEncrypted = encryptSecret(body.password);

  const next: SmtpSettings = {
    host: body.host,
    port: body.port,
    username: body.username,
    passwordEncrypted,
    encryption: body.encryption,
    fromEmail: body.fromEmail,
    fromName: body.fromName,
    notifyEmail: body.notifyEmail,
    // a change to the connection makes the last test result out of date
    lastTest: undefined,
  };
  await saveSmtp(next);
  await audit(adminId, "updated", "email settings", "smtp");
  return ok(describeSmtp(next));
}

async function testSmtp(request: Parameters<Parameters<typeof adminRoute>[0]>[0]["request"], adminId: string) {
  const body = await readJson(request, z.object({ to: emailAddress.optional() }));
  const smtp = await loadSmtp();
  let result = await verifySmtp(smtp);
  let message = result.ok ? "Connected to the mail server." : result.message;

  if (result.ok && body.to) {
    const site = mergeSite(await readSiteSettings());
    result = await sendMail(
      {
        to: body.to,
        subject: `Test email from ${site.name}`,
        text: `This is a test email from the ${site.name} website. If you can read it, email delivery is working.`,
        html: emailLayout(
          "Email delivery is working",
          `<p style="margin:0;font-size:15px;line-height:1.6">This is a test email from the ${escapeHtml(site.name)} website. If you can read it, enquiry notifications will reach you too.</p>`,
          site.name,
        ),
      },
      smtp,
    );
    message = result.ok ? `Connected, and a test email was sent to ${body.to}.` : result.message;
  }

  const lastTest = { ok: result.ok, at: new Date().toISOString(), message };
  await saveSmtp({ ...smtp, lastTest });
  await audit(adminId, "tested", "email settings", "smtp", result.ok ? "ok" : "failed");
  return ok({ ...describeSmtp({ ...smtp, lastTest }), test: lastTest });
}

/* ------------------------------------------------------------------ routing */

export const GET = adminRoute(async ({ params }) => {
  const group = param(params.group);
  if (group === "site") return getSite();
  if (group === "smtp") return ok(describeSmtp(await loadSmtp()));
  throw notFound();
});

export const PUT = adminRoute(async ({ request, session, params }) => {
  const group = param(params.group);
  if (group === "site") return putSite(request, session.user.id);
  if (group === "smtp") return putSmtp(request, session.user.id);
  throw notFound();
});

export const POST = adminRoute(async ({ request, session, params }) => {
  if (param(params.group) === "smtp-test") return testSmtp(request, session.user.id);
  throw notFound();
});
