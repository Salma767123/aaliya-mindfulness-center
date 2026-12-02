/**
 * Email delivery through the SMTP server configured in the admin panel.
 *
 * The settings live in the `settings` table under "smtp". The password is stored
 * encrypted and is only ever decrypted here, at the moment of sending. Nothing in
 * this module returns it, logs it or includes it in an error message.
 */
import "server-only";
import { eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { decryptSecret } from "./crypto";
import { getDb, schema } from "./db/client";

export type SmtpSettings = {
  host: string;
  port: number;
  username: string;
  /** Encrypted. Empty when no password has been saved. */
  passwordEncrypted: string;
  encryption: "ssl" | "starttls" | "none";
  fromEmail: string;
  fromName: string;
  /** Where enquiry notifications are sent. */
  notifyEmail: string;
  /** Result of the last connection test, for the status line in the admin panel. */
  lastTest?: { ok: boolean; at: string; message: string };
};

export const EMPTY_SMTP: SmtpSettings = {
  host: "",
  port: 587,
  username: "",
  passwordEncrypted: "",
  encryption: "starttls",
  fromEmail: "",
  fromName: "",
  notifyEmail: "",
};

export async function loadSmtp(): Promise<SmtpSettings> {
  const [row] = await getDb().select({ value: schema.settings.value }).from(schema.settings).where(eq(schema.settings.key, "smtp")).limit(1);
  return { ...EMPTY_SMTP, ...((row?.value as Partial<SmtpSettings>) ?? {}) };
}

export async function saveSmtp(value: SmtpSettings): Promise<void> {
  await getDb()
    .insert(schema.settings)
    .values({ key: "smtp", value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
}

/** Enough is filled in to try sending. */
export function isSmtpConfigured(settings: SmtpSettings): boolean {
  return Boolean(settings.host && settings.port && settings.fromEmail);
}

// Addresses people type for Google mail that are not its sending server. (smtp.google.com
// exists, but only receives mail for google.com: it never answers on ports 465 or 587.)
const NOT_GOOGLE_SMTP = new Set(["smtp.google.com", "mail.google.com", "google.com", "gmail.com", "www.gmail.com", "mail.gmail.com", "smtp.gmail.co", "smtp.gmai.com"]);
const GOOGLE_SMTP = new Set(["smtp.gmail.com", "smtp.googlemail.com", "smtp-relay.gmail.com"]);

/** A message a non-technical administrator can act on. Never includes credentials. */
function explain(error: unknown, host = "", port = 0, encryption = ""): string {
  const code = (error as { code?: string })?.code ?? "";
  const response = (error as { responseCode?: number })?.responseCode ?? 0;
  const name = host.trim().toLowerCase();
  const unreachable = ["ESOCKET", "ECONNECTION", "ECONNREFUSED", "ETIMEDOUT", "ETIME", "EDNS", "ENOTFOUND"].includes(code);
  if (unreachable && NOT_GOOGLE_SMTP.has(name)) {
    return `"${name}" is not the server Gmail sends through. For Gmail or Google Workspace, set the host to smtp.gmail.com (port 465 with SSL/TLS).`;
  }
  // The server is there, but the two sides are waiting for different things to happen first.
  if (unreachable || code === "ETLS") {
    if (port === 465 && encryption !== "ssl") return "Port 465 expects SSL/TLS. Change the encryption to SSL/TLS, or use port 587 with STARTTLS.";
    if (port === 587 && encryption === "ssl") return "Port 587 expects STARTTLS. Change the encryption to STARTTLS, or use port 465 with SSL/TLS.";
  }
  if (code === "EAUTH" || response === 535 || response === 534) {
    return GOOGLE_SMTP.has(name)
      ? "Google did not accept the username or password. It needs an app password here, not your normal one: in your Google Account turn on 2-Step Verification, then create one under App passwords."
      : "The mail server did not accept the username or password.";
  }
  if (code === "ESOCKET" || code === "ECONNECTION" || code === "ECONNREFUSED") return "Could not connect to the mail server. Check the host, port and encryption.";
  if (code === "ETIMEDOUT" || code === "ETIME") return "The mail server did not answer in time. Check the host and port.";
  if (code === "EDNS" || code === "ENOTFOUND") return "The mail server's address could not be found. Check the host name.";
  if (code === "EENVELOPE" || response === 550 || response === 553) return "The mail server refused the sender or recipient address.";
  if (code === "ETLS") return "A secure connection could not be set up. Try a different encryption setting.";
  return "The mail server reported a problem. Check the settings and try again.";
}

function transport(settings: SmtpSettings) {
  const password = settings.passwordEncrypted ? decryptSecret(settings.passwordEncrypted) : null;
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.encryption === "ssl",
    requireTLS: settings.encryption === "starttls",
    ignoreTLS: settings.encryption === "none",
    auth: settings.username ? { user: settings.username, pass: password ?? "" } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

export type MailResult = { ok: true } | { ok: false; reason: "not_configured" | "failed"; message: string };

/** Checks that the server can be reached and accepts the credentials, without sending anything. */
export async function verifySmtp(settings?: SmtpSettings): Promise<MailResult> {
  const smtp = settings ?? (await loadSmtp());
  if (!isSmtpConfigured(smtp)) return { ok: false, reason: "not_configured", message: "Fill in the host, port and sender address first." };
  if (smtp.passwordEncrypted && decryptSecret(smtp.passwordEncrypted) === null) {
    return { ok: false, reason: "failed", message: "The saved password can no longer be read. Enter it again and save." };
  }
  const mailer = transport(smtp);
  try {
    await mailer.verify();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: "failed", message: explain(error, smtp.host, smtp.port, smtp.encryption) };
  } finally {
    mailer.close();
  }
}

export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string };

export async function sendMail(mail: Mail, settings?: SmtpSettings): Promise<MailResult> {
  const smtp = settings ?? (await loadSmtp());
  if (!isSmtpConfigured(smtp)) return { ok: false, reason: "not_configured", message: "Email is not set up yet." };
  const mailer = transport(smtp);
  try {
    await mailer.sendMail({
      from: smtp.fromName ? { name: smtp.fromName, address: smtp.fromEmail } : smtp.fromEmail,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      replyTo: mail.replyTo,
    });
    return { ok: true };
  } catch (error) {
    console.error("[mail] send failed:", (error as { code?: string })?.code ?? "unknown");
    return { ok: false, reason: "failed", message: explain(error, smtp.host, smtp.port, smtp.encryption) };
  } finally {
    mailer.close();
  }
}

/** Escapes text for use inside an HTML email. */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** A plain, brand-coloured wrapper for the few emails the site sends. */
export function emailLayout(title: string, bodyHtml: string, siteName: string): string {
  return `<!doctype html><html><body style="margin:0;background:#eef4ef;font-family:Arial,Helvetica,sans-serif;color:#0d1512">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4ef;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#053a25;color:#ffffff;padding:18px 24px;font-size:15px;letter-spacing:.04em">${escapeHtml(siteName)}</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0d1512">${escapeHtml(title)}</h1>${bodyHtml}</td></tr>
</table></td></tr></table></body></html>`;
}
