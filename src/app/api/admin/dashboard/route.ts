/** GET /api/admin/dashboard  the numbers and recent items on the admin home screen, all read from the database. */
import { desc, sql } from "drizzle-orm";
import { adminRoute } from "@/server/admin-route";
import { readSiteSettings } from "@/server/content/queries";
import { mergeSite } from "@/server/content/site";
import { getDb, schema } from "@/server/db/client";
import { env } from "@/server/env";
import { ok } from "@/server/http";
import { isSmtpConfigured, loadSmtp } from "@/server/mail";
import { storageMode } from "@/server/storage";

type Counts = {
  posts_published: number;
  posts_draft: number;
  posts_scheduled: number;
  videos: number;
  gallery_photos: number;
  portfolio: number;
  services: number;
  testimonials: number;
  enquiries: number;
  enquiries_new: number;
  enquiries_open: number;
  samples: number;
  sample_testimonials: number;
};

export const GET = adminRoute(async () => {
  const db = getDb();
  const counts = (
    await db.execute(sql`
      select
        (select count(*)::int from posts where status = 'published' and published_at <= now()) as posts_published,
        (select count(*)::int from posts where status = 'draft') as posts_draft,
        (select count(*)::int from posts where status = 'published' and published_at > now()) as posts_scheduled,
        (select count(*)::int from videos where status = 'published') as videos,
        (select count(*)::int from gallery_images where status = 'published') as gallery_photos,
        (select count(*)::int from portfolio_entries where status = 'published') as portfolio,
        (select count(*)::int from services where status = 'published' and is_active) as services,
        (select count(*)::int from testimonials where status = 'published') as testimonials,
        (select count(*)::int from enquiries) as enquiries,
        (select count(*)::int from enquiries where status = 'new') as enquiries_new,
        (select count(*)::int from enquiries where status in ('contacted', 'in_progress')) as enquiries_open,
        ((select count(*) from posts where sample and status = 'published')
          + (select count(*) from videos where sample and status = 'published')
          + (select count(*) from gallery_images where sample and status = 'published')
          + (select count(*) from portfolio_entries where sample and status = 'published'))::int as samples,
        (select count(*)::int from testimonials where sample and status = 'published') as sample_testimonials
    `)
  ).rows[0] as Counts;

  const recentEnquiries = await db
    .select({ id: schema.enquiries.id, name: schema.enquiries.name, subject: schema.enquiries.subject, status: schema.enquiries.status, createdAt: schema.enquiries.createdAt })
    .from(schema.enquiries)
    .orderBy(desc(schema.enquiries.createdAt))
    .limit(6);

  const recentContent = (
    await db.execute(sql`
      select * from (
        select id, 'posts' as kind, title, status, updated_at from posts
        union all select id, 'videos', title, status, updated_at from videos
        union all select id, 'gallery', coalesce(nullif(title, ''), 'Untitled photo'), status, updated_at from gallery_images
        union all select id, 'portfolio', title, status, updated_at from portfolio_entries
        union all select id, 'services', title, status, updated_at from services
      ) as recent
      order by updated_at desc
      limit 8
    `)
  ).rows as Array<{ id: string; kind: string; title: string; status: string; updated_at: string }>;

  const [smtp, site] = await Promise.all([loadSmtp(), readSiteSettings().then(mergeSite)]);

  return ok({
    counts: {
      postsPublished: counts.posts_published,
      postsDraft: counts.posts_draft,
      postsScheduled: counts.posts_scheduled,
      videos: counts.videos,
      galleryPhotos: counts.gallery_photos,
      portfolio: counts.portfolio,
      services: counts.services,
      testimonials: counts.testimonials,
      enquiries: counts.enquiries,
      enquiriesNew: counts.enquiries_new,
      enquiriesOpen: counts.enquiries_open,
    },
    recentEnquiries,
    recentContent: recentContent.map((item) => ({ id: item.id, kind: item.kind, title: item.title, status: item.status, updatedAt: item.updated_at })),
    // things an administrator should know about, each worked out from the real state of the site
    notices: {
      sampleContent: counts.samples,
      sampleTestimonials: counts.sample_testimonials,
      previewMode: site.preview,
      emailConfigured: isSmtpConfigured(smtp),
      emailNoRecipient: isSmtpConfigured(smtp) && !smtp.notifyEmail,
      emailLastTestFailed: smtp.lastTest ? !smtp.lastTest.ok : false,
      storage: storageMode(),
      secretsReady: env.appSecret.length >= 32,
    },
  });
});
