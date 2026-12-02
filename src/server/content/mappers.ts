/**
 * Database rows to the shapes the public pages already use (src/types/content.ts).
 * The pages were built against those shapes, so nothing about them changes when
 * the content starts coming from the database.
 */
import { images } from "@/content/images";
import { docToBlocks, readingMinutes } from "@/lib/rich-text";
import type { GalleryImage, ImageAsset, PortfolioEntry, Post, Service, Testimonial, Video } from "@/types/content";
import type { schema } from "../db/client";

type Row<T extends keyof typeof schema> = (typeof schema)[T] extends { $inferSelect: infer R } ? R : never;

/** Shown where an entry has no picture yet, so a layout never has a hole in it. */
export const PLACEHOLDER_IMAGE: ImageAsset = images.leaves;

/** The site's working timezone: dates are shown as they fall in Madurai. */
export const SITE_TIME_ZONE = "Asia/Kolkata";

const isoDate = new Intl.DateTimeFormat("en-CA", { timeZone: SITE_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** YYYY-MM-DD in the site's timezone. */
export function toIsoDate(value: Date | null | undefined): string {
  return isoDate.format(value ?? new Date());
}

export function paragraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The id of a YouTube video from any of its usual addresses, or from the bare id. */
export function youtubeId(input: string): string | null {
  const value = input.trim();
  if (/^[\w-]{11}$/.test(value)) return value;
  const match = value.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i);
  return match ? match[1] : null;
}

export function vimeoId(input: string): string | null {
  const value = input.trim();
  if (/^\d{6,12}$/.test(value)) return value;
  const match = value.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d{6,12})/i);
  return match ? match[1] : null;
}

export function toService(row: Row<"services">, position: number): Service {
  const seo = { title: row.seoTitle || undefined, description: row.seoDescription || undefined };
  return {
    slug: row.slug,
    index: String(position + 1).padStart(2, "0"),
    title: row.title,
    summary: row.summary,
    description: paragraphs(row.description),
    items: row.items ?? [],
    image: row.image ?? PLACEHOLDER_IMAGE,
    category: row.category || undefined,
    ...(seo.title || seo.description ? { seo } : {}),
  };
}

export function toVideo(row: Row<"videos">): Video {
  return {
    id: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    duration: row.duration,
    youtubeId: row.sourceType === "youtube" ? youtubeId(row.sourceUrl) : null,
    vimeoId: row.sourceType === "vimeo" ? vimeoId(row.sourceUrl) : null,
    fileUrl: row.sourceType === "file" && row.sourceUrl ? row.sourceUrl : null,
    poster: row.poster ?? PLACEHOLDER_IMAGE,
    featured: row.isFeatured || undefined,
    sample: row.sample,
  };
}

export function toGalleryImage(row: Row<"galleryImages">): GalleryImage {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    image: row.image ?? PLACEHOLDER_IMAGE,
    sample: row.sample,
  };
}

export function toPost(row: Row<"posts">, category: string | null): Post {
  const seo = { title: row.seoTitle || undefined, description: row.seoDescription || undefined, image: row.ogImage ?? undefined };
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    category: category ?? "General",
    date: toIsoDate(row.publishedAt ?? row.createdAt),
    readMinutes: row.readMinutes > 0 ? row.readMinutes : readingMinutes(row.content),
    cover: row.cover ?? PLACEHOLDER_IMAGE,
    body: docToBlocks(row.content),
    featured: row.isFeatured || undefined,
    sample: row.sample,
    author: row.author || undefined,
    ...(seo.title || seo.description || seo.image ? { seo } : {}),
  };
}

export function toPortfolioEntry(row: Row<"portfolioEntries">): PortfolioEntry {
  const seo = { title: row.seoTitle || undefined, description: row.seoDescription || undefined };
  return {
    slug: row.slug,
    title: row.title,
    category: row.category,
    scope: row.scope,
    summary: row.summary,
    body: paragraphs(row.body),
    highlights: row.highlights ?? [],
    cover: row.cover ?? PLACEHOLDER_IMAGE,
    gallery: row.gallery ?? [],
    sample: row.sample,
    date: row.eventDate || undefined,
    ...(seo.title || seo.description ? { seo } : {}),
  };
}

export function toTestimonial(row: Row<"testimonials">): Testimonial {
  return {
    id: row.id,
    quote: row.quote,
    attribution: row.attribution,
    context: row.context,
    sample: row.sample,
    image: row.image,
    featured: row.isFeatured || undefined,
  };
}
