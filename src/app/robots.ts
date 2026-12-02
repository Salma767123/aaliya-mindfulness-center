import type { MetadataRoute } from "next";
import { getSite } from "@/lib/api";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSite();
  return {
    // the admin panel and the APIs are not pages for search engines
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
