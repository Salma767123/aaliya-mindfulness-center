/**
 * What the public site reads. Every query here returns published content only,
 * already in the shapes the pages use. Nothing here returns drafts, enquiries,
 * settings secrets or administrator details.
 *
 * Callers: src/lib/api.ts (which adds caching and the built-in fallback).
 */
import { and, asc, desc, eq, isNotNull, lte, sql } from "drizzle-orm";
import type { GalleryImage, PageKey, PageSeo, PortfolioEntry, Post, Service, SiteSettings, Testimonial, Video } from "@/types/content";
import { getDb, schema } from "../db/client";
import { toGalleryImage, toPortfolioEntry, toPost, toService, toTestimonial, toVideo } from "./mappers";

const { contentBlocks, galleryImages, portfolioEntries, postCategories, posts, seoPages, services, settings, testimonials, videos } = schema;

export async function listServices(): Promise<Service[]> {
  const rows = await getDb()
    .select()
    .from(services)
    .where(and(eq(services.status, "published"), eq(services.isActive, true)))
    .orderBy(asc(services.sortOrder), asc(services.title));
  return rows.map(toService);
}

export async function listVideos(): Promise<Video[]> {
  const rows = await getDb()
    .select()
    .from(videos)
    .where(eq(videos.status, "published"))
    .orderBy(asc(videos.sortOrder), desc(videos.publishedAt), asc(videos.title));
  return rows.map(toVideo);
}

/** The Gallery's photographs, in their set order. */
export async function listGalleryImages(): Promise<GalleryImage[]> {
  const rows = await getDb()
    .select()
    .from(galleryImages)
    .where(and(eq(galleryImages.status, "published"), isNotNull(galleryImages.image)))
    .orderBy(asc(galleryImages.sortOrder), desc(galleryImages.createdAt));
  return rows.map(toGalleryImage);
}

/** Published posts whose time has come, newest first. */
export async function listPosts(): Promise<Post[]> {
  const rows = await getDb()
    .select({ post: posts, category: postCategories.name })
    .from(posts)
    .leftJoin(postCategories, eq(posts.categoryId, postCategories.id))
    .where(and(eq(posts.status, "published"), lte(posts.publishedAt, sql`now()`)))
    .orderBy(desc(posts.publishedAt), asc(posts.title));
  return rows.map((row) => toPost(row.post, row.category));
}

/** Category names in their set order, for the filters. */
export async function listPostCategoryNames(): Promise<string[]> {
  const rows = await getDb().select({ name: postCategories.name }).from(postCategories).orderBy(asc(postCategories.sortOrder), asc(postCategories.name));
  return rows.map((row) => row.name);
}

export async function listPortfolio(): Promise<PortfolioEntry[]> {
  const rows = await getDb()
    .select()
    .from(portfolioEntries)
    .where(eq(portfolioEntries.status, "published"))
    .orderBy(asc(portfolioEntries.sortOrder), asc(portfolioEntries.title));
  return rows.map(toPortfolioEntry);
}

export async function listTestimonials(): Promise<Testimonial[]> {
  const rows = await getDb()
    .select()
    .from(testimonials)
    .where(eq(testimonials.status, "published"))
    .orderBy(desc(testimonials.isFeatured), asc(testimonials.sortOrder), asc(testimonials.createdAt));
  return rows.map(toTestimonial);
}

/** One of the single documents (therapist, about, values and so on), or null when it has never been saved. */
export async function readBlock<T>(key: string): Promise<T | null> {
  const [row] = await getDb().select({ value: contentBlocks.value }).from(contentBlocks).where(eq(contentBlocks.key, key)).limit(1);
  return row ? (row.value as T) : null;
}

/** The saved site settings. Only the public group: the SMTP row is never read here. */
export async function readSiteSettings(): Promise<Partial<SiteSettings> | null> {
  const [row] = await getDb().select({ value: settings.value }).from(settings).where(eq(settings.key, "site")).limit(1);
  return row ? (row.value as Partial<SiteSettings>) : null;
}

export async function readPageSeo(key: PageKey): Promise<PageSeo | null> {
  const [row] = await getDb().select().from(seoPages).where(eq(seoPages.key, key)).limit(1);
  if (!row) return null;
  return {
    title: row.title,
    description: row.description,
    keywords: row.keywords,
    canonical: row.canonical,
    ogTitle: row.ogTitle,
    ogDescription: row.ogDescription,
    ogImage: row.ogImage,
    noIndex: row.noIndex,
  };
}
