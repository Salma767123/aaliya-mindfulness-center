import type { MetadataRoute } from "next";
import { getPortfolio, getPosts, getSite } from "@/lib/api";
import { navigation } from "@/content/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, portfolio, site] = await Promise.all([getPosts(), getPortfolio(), getSite()]);

  return [
    ...navigation.map((item) => ({
      url: `${site.url}${item.href === "/" ? "" : item.href}`,
      changeFrequency: "monthly" as const,
      priority: item.href === "/" ? 1 : 0.8,
    })),
    ...posts.map((post) => ({
      url: `${site.url}/blogs/${post.slug}`,
      lastModified: post.date,
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
    ...portfolio.map((entry) => ({
      url: `${site.url}/portfolio/${entry.slug}`,
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
  ];
}
