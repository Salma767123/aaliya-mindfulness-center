/**
 * The site's built-in content for everything the admin panel manages as a single
 * document: settings, the About page's words and the fixed pages' search details.
 *
 * These are what the database is first filled with (scripts/seed.ts) and what the
 * site falls back to when no database is configured.
 */
import type { AboutContent, PageKey, PageSeo, SiteSettings } from "@/types/content";
import { images } from "./images";
import { site } from "./site";

export const defaultSite: SiteSettings = {
  name: site.name,
  shortName: site.shortName,
  descriptor: site.descriptor,
  tagline: site.tagline,
  description: site.description,
  url: site.url,
  locale: site.locale,
  preview: site.preview,
  phone: { ...site.phone },
  whatsapp: { ...site.whatsapp },
  email: site.email,
  address: {
    lines: [...site.address.lines],
    city: site.address.city,
    region: site.address.region,
    country: site.address.country,
    mapQuery: site.address.mapQuery,
    mapUrl: "",
  },
  hours: { ...site.hours },
  socials: [...site.socials],
  vision: site.vision,
  logo: null,
  favicon: null,
  footer: { description: "" },
};

export const defaultAbout: AboutContent = {
  hero: {
    eyebrow: "About the center",
    lead: "Here for",
    lede: `${site.name} is a center for psychological counseling, mindfulness and mental health education in Madurai, working with individuals, families, institutions and organizations.`,
  },
  practice: {
    heading: "Five kinds of work,\n*one way of working.*",
    intro:
      "People come here at very different moments: in the middle of a difficult season, at a point of decision, or simply wanting to understand themselves better.",
  },
  philosophy: {
    heading: "We listen first.\n*Everything else follows.*",
    principles: [
      {
        title: "Evidence before opinion",
        body: "Evidence-based psychological approaches guide the work, adapted to the person rather than applied by formula.",
      },
      {
        title: "Confidence, kept",
        body: "Confidentiality and ethical practice are the conditions that make honest conversation possible.",
      },
      {
        title: "The whole person",
        body: "Mind, emotion and well-being are treated together, because that is how they are lived.",
      },
      {
        title: "Rooted in community",
        body: "Mental health is shaped by where we live, learn and work, so the center's programmes reach institutions and communities too.",
      },
    ],
  },
  values: {
    eyebrow: "Our values",
    lede: "Five values sit behind every session, workshop and programme. Take hold of the line and draw it across.",
  },
};

const blank: PageSeo = {
  title: "",
  description: "",
  keywords: "",
  canonical: "",
  ogTitle: "",
  ogDescription: "",
  ogImage: null,
  noIndex: false,
};

/** Search-engine details for the fixed pages, as the site has always declared them. */
export const defaultSeo: Record<PageKey, PageSeo> = {
  home: {
    ...blank,
    title: `${site.name} | Psychological Counseling & Mindfulness in Madurai`,
    description: site.description,
    canonical: "/",
    ogImage: images.swanLake,
  },
  about: {
    ...blank,
    title: "About",
    description:
      "About Aaliya Mindfulness Center in Madurai: the practice, the therapist, the philosophy and the values behind the work.",
    canonical: "/about",
  },
  gallery: {
    ...blank,
    title: "Gallery",
    description: "Photographs and videos from Aaliya Mindfulness Center: counseling, mindfulness practice, training, awareness talks and community work.",
    canonical: "/gallery",
  },
  blogs: {
    ...blank,
    title: "Blogs",
    description:
      "Articles on mindfulness, emotional health, counseling, family life and well-being at work from Aaliya Mindfulness Center.",
    canonical: "/blogs",
  },
  portfolio: {
    ...blank,
    title: "Portfolio",
    description:
      "Professional work from Aaliya Mindfulness Center: awareness talks, television programmes, published articles, training and community outreach.",
    canonical: "/portfolio",
  },
  contact: {
    ...blank,
    title: "Contact & Appointments",
    description:
      "Request an appointment with Aaliya Mindfulness Center in Madurai. Call +91 96261 62662 or send a confidential enquiry.",
    canonical: "/contact",
  },
};

export const PAGE_KEYS: PageKey[] = ["home", "about", "gallery", "blogs", "portfolio", "contact"];

export const PAGE_LABELS: Record<PageKey, string> = {
  home: "Home",
  about: "About",
  gallery: "Gallery",
  blogs: "Blogs",
  portfolio: "Portfolio",
  contact: "Contact",
};
