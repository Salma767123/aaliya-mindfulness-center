/**
 * Public, read-only content API. Everything here is already shown on the website:
 * published content, public contact details and page metadata. It never returns
 * drafts, enquiries, email settings or administrator details.
 *
 *   GET /api/public/services
 *   GET /api/public/videos
 *   GET /api/public/gallery          the Gallery page: { photos, videos }
 *   GET /api/public/posts            GET /api/public/posts/<slug>     GET /api/public/posts/featured
 *   GET /api/public/post-categories
 *   GET /api/public/portfolio        GET /api/public/portfolio/<slug>
 *   GET /api/public/testimonials
 *   GET /api/public/about
 *   GET /api/public/settings
 *   GET /api/public/seo/<page>
 */
import type { NextRequest } from "next/server";
import { PAGE_KEYS } from "@/content/defaults";
import * as api from "@/lib/api";
import { failure, notFound, ok } from "@/server/http";
import type { PageKey } from "@/types/content";

const CACHE = { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600" };

async function read(path: string[]): Promise<unknown> {
  const [section, item, extra] = path;
  if (extra) throw notFound();
  switch (section) {
    case "services":
      if (item) throw notFound();
      return api.getServices();
    case "videos":
      if (item) throw notFound();
      return api.getVideos();
    case "gallery": {
      if (item) throw notFound();
      const [photos, videos] = await Promise.all([api.getGalleryImages(), api.getVideos()]);
      return { photos, videos };
    }
    case "posts": {
      if (!item) return api.getPosts();
      if (item === "featured") return (await api.getPosts()).filter((post) => post.featured);
      const post = await api.getPost(item);
      if (!post) throw notFound("That article does not exist.");
      return post;
    }
    case "post-categories":
      if (item) throw notFound();
      return api.getPostCategories();
    case "portfolio": {
      if (!item) return api.getPortfolio();
      const entry = await api.getPortfolioEntry(item);
      if (!entry) throw notFound("That portfolio entry does not exist.");
      return entry;
    }
    case "testimonials":
      if (item) throw notFound();
      return api.getTestimonials();
    case "about": {
      if (item) throw notFound();
      const [about, therapist, values, reasons] = await Promise.all([api.getAbout(), api.getTherapist(), api.getValues(), api.getReasons()]);
      return { about, therapist, values, reasons };
    }
    case "settings":
      if (item) throw notFound();
      return api.getSite();
    case "seo":
      if (!item || !PAGE_KEYS.includes(item as PageKey)) throw notFound();
      return api.getPageSeo(item as PageKey);
    default:
      throw notFound();
  }
}

export async function GET(_request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  try {
    const { path } = await context.params;
    return ok(await read(path), { headers: CACHE });
  } catch (error) {
    return failure(error);
  }
}
