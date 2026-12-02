/**
 * First fill of the database: the content the site was built with.
 *
 * Every step only fills what is empty, so running it again never overwrites or
 * duplicates anything an administrator has changed. Stand-in articles, videos,
 * gallery photographs, portfolio entries and testimonials keep their "sample"
 * flag, so the admin panel shows them as samples to replace.
 */
import { sql } from "drizzle-orm";
import { approach, mindfulNotes, reasons, services, testimonials, therapist, values, visionStages } from "@/content/center";
import { defaultAbout, defaultSeo, defaultSite, PAGE_KEYS } from "@/content/defaults";
import { galleryPhotos } from "@/content/gallery";
import { portfolio } from "@/content/portfolio";
import { postCategories, posts } from "@/content/posts";
import { videos } from "@/content/videos";
import { blocksToDoc } from "@/lib/rich-text";
import { slugify } from "@/lib/slug";
import type { Database } from "../db/client";
import { schema } from "../db/client";

type Log = (message: string) => void;

async function isEmpty(db: Database, table: Parameters<Database["select"]>[0] extends never ? never : unknown): Promise<boolean> {
  const result = await db.execute(sql`select exists (select 1 from ${table as never}) as "filled"`);
  return !(result.rows[0] as { filled: boolean }).filled;
}

export async function seedDatabase(db: Database, log: Log = () => {}): Promise<void> {
  /* ---------------------------------------------------------------- single documents */
  const { url: _url, ...siteWithoutUrl } = defaultSite;
  void _url;
  await db.insert(schema.settings).values({ key: "site", value: siteWithoutUrl }).onConflictDoNothing();

  const blocks: Record<string, unknown> = {
    therapist,
    about: defaultAbout,
    values,
    reasons,
    approach,
    vision: visionStages,
    mindful_notes: mindfulNotes,
  };
  for (const [key, value] of Object.entries(blocks)) {
    await db.insert(schema.contentBlocks).values({ key, value }).onConflictDoNothing();
  }

  for (const key of PAGE_KEYS) {
    await db
      .insert(schema.seoPages)
      .values({ key, ...defaultSeo[key] })
      .onConflictDoNothing();
  }

  /* ---------------------------------------------------------------- services */
  if (await isEmpty(db, schema.services)) {
    await db.insert(schema.services).values(
      services.map((service, index) => ({
        slug: service.slug,
        title: service.title,
        summary: service.summary,
        items: service.items,
        image: service.image,
        status: "published" as const,
        isActive: true,
        sortOrder: index,
      })),
    );
    log(`services: ${services.length} added`);
  }

  /* ---------------------------------------------------------------- articles */
  if (await isEmpty(db, schema.postCategories)) {
    await db.insert(schema.postCategories).values(postCategories.map((name, index) => ({ name, slug: slugify(name), sortOrder: index })));
  }
  if (await isEmpty(db, schema.posts)) {
    const categories = await db.select().from(schema.postCategories);
    const idOf = new Map(categories.map((category) => [category.name, category.id]));
    await db.insert(schema.posts).values(
      posts.map((post) => ({
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        content: blocksToDoc(post.body),
        cover: post.cover,
        categoryId: idOf.get(post.category) ?? null,
        // midday in India, so the date reads the same in every timezone
        publishedAt: new Date(`${post.date}T06:30:00Z`),
        status: "published" as const,
        isFeatured: Boolean(post.featured),
        readMinutes: post.readMinutes,
        sample: post.sample,
      })),
    );
    log(`articles: ${posts.length} added`);
  }

  /* ---------------------------------------------------------------- videos */
  if (await isEmpty(db, schema.videos)) {
    await db.insert(schema.videos).values(
      videos.map((video, index) => ({
        slug: video.id,
        title: video.title,
        description: video.description,
        category: video.category,
        duration: video.duration,
        sourceType: video.youtubeId ? ("youtube" as const) : ("none" as const),
        sourceUrl: video.youtubeId ? `https://www.youtube.com/watch?v=${video.youtubeId}` : "",
        poster: video.poster,
        isFeatured: Boolean(video.featured),
        sample: video.sample,
        status: "published" as const,
        sortOrder: index,
        publishedAt: new Date(),
      })),
    );
    log(`videos: ${videos.length} added`);
  }

  /* ---------------------------------------------------------------- gallery photographs */
  if (await isEmpty(db, schema.galleryImages)) {
    await db.insert(schema.galleryImages).values(
      galleryPhotos.map((photo, index) => ({
        title: photo.title,
        category: photo.category,
        image: photo.image,
        sample: photo.sample,
        status: "published" as const,
        sortOrder: index,
      })),
    );
    log(`gallery: ${galleryPhotos.length} sample photographs added`);
  }

  /* ---------------------------------------------------------------- portfolio */
  if (await isEmpty(db, schema.portfolioEntries)) {
    await db.insert(schema.portfolioEntries).values(
      portfolio.map((entry, index) => ({
        slug: entry.slug,
        title: entry.title,
        category: entry.category,
        scope: entry.scope,
        summary: entry.summary,
        body: entry.body.join("\n\n"),
        highlights: entry.highlights,
        cover: entry.cover,
        gallery: entry.gallery,
        sample: entry.sample,
        status: "published" as const,
        sortOrder: index,
      })),
    );
    log(`portfolio: ${portfolio.length} added`);
  }

  /* ---------------------------------------------------------------- testimonials */
  // The site's stand-in quotes, kept exactly as they were: marked as samples, which the
  // public pages label as such. They are placeholders for the administrator to replace.
  if (await isEmpty(db, schema.testimonials)) {
    await db.insert(schema.testimonials).values(
      testimonials.map((testimonial, index) => ({
        quote: testimonial.quote,
        attribution: testimonial.attribution,
        context: testimonial.context,
        sample: testimonial.sample,
        status: "published" as const,
        sortOrder: index,
      })),
    );
    log(`testimonials: ${testimonials.length} sample entries added`);
  }
}
