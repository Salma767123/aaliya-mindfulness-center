/**
 * Small cryptographic helpers: random tokens, hashes for lookup, and
 * authenticated encryption for the few secrets kept in the database.
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/** A URL-safe random token. 32 bytes is 256 bits of entropy. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Constant-time comparison of two strings. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * A keyed hash for values that must be matched but never read back (a visitor's
 * address in a rate-limit key). Without APP_SECRET it falls back to a plain hash.
 */
export function keyedHash(value: string): string {
  if (!env.appSecret) return sha256(`amc:${value}`);
  return createHmac("sha256", env.appSecret).update(value).digest("hex");
}

export class MissingSecretError extends Error {
  constructor() {
    super("APP_SECRET is not set, so secrets cannot be stored. Add it to the environment and try again.");
    this.name = "MissingSecretError";
  }
}

function secretKey(): Buffer {
  if (env.appSecret.length < 32) throw new MissingSecretError();
  return Buffer.from(hkdfSync("sha256", env.appSecret, "amc-secrets", "aes-256-gcm:v1", 32));
}

/** Encrypts a secret for storage: "v1.<iv>.<tag>.<ciphertext>", each part base64url. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

/** Reverses encryptSecret. Returns null when the value cannot be read (wrong key or damaged). */
export function decryptSecret(stored: string): string | null {
  try {
    const [version, iv, tag, data] = stored.split(".");
    if (version !== "v1" || !iv || !tag || !data) return null;
    const decipher = createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
