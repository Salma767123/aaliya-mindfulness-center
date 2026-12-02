/**
 * Names for the cached content. The public data layer (src/lib/api.ts) tags what
 * it reads; the admin API refreshes a tag after a change, and the pages that used
 * it are rebuilt on their next visit.
 */
export const TAGS = {
  services: "cms:services",
  videos: "cms:videos",
  gallery: "cms:gallery",
  posts: "cms:posts",
  portfolio: "cms:portfolio",
  testimonials: "cms:testimonials",
  blocks: "cms:blocks",
  site: "cms:site",
  seo: "cms:seo",
} as const;

export type Tag = (typeof TAGS)[keyof typeof TAGS];
