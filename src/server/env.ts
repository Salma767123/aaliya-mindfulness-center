/**
 * Server configuration, read from the environment. Nothing here is sent to the browser.
 * See .env.example for what each variable is for.
 */

function productionUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  // On Vercel the project's production address is known without any setting.
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const env = {
  /** Postgres connection string. Without it the site serves its built-in content and the admin is unavailable. */
  get databaseUrl() {
    return process.env.DATABASE_URL?.trim() ?? "";
  },
  /** Long random string. Encrypts stored secrets (the SMTP password) and keys the rate limiter. */
  get appSecret() {
    return process.env.APP_SECRET?.trim() ?? "";
  },
  /** Vercel Blob token. Without it uploads are written to the local disk (development only). */
  get blobToken() {
    return process.env.BLOB_READ_WRITE_TOKEN?.trim() ?? "";
  },
  /** One-time code that allows the first administrator to be created at /admin/setup. */
  get setupToken() {
    return process.env.ADMIN_SETUP_TOKEN?.trim() ?? "";
  },
  get siteUrl() {
    return productionUrl();
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  /** True on Vercel, where a request body cannot exceed about 4.5 MB. */
  get isVercel() {
    return Boolean(process.env.VERCEL);
  },
};

export function hasDatabase(): boolean {
  return env.databaseUrl.length > 0;
}
