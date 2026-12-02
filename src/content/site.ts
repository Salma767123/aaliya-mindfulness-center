/**
 * Site-wide settings. In the next phase these come from the admin panel
 * (contact details, SEO defaults, SMTP-backed enquiry form).
 */
export const site = {
  name: "Aaliya Mindfulness Center",
  shortName: "Aaliya",
  descriptor: "Mindfulness Center",
  tagline: "Nurturing Minds, Empowering Lives",
  description:
    "Aaliya Mindfulness Center in Madurai offers psychological counseling, mindfulness and wellness programmes, training, educational programmes and community outreach, with confidential and compassionate care.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "en_IN",

  /**
   * Preview mode. While true, stand-in content (testimonials, articles, videos,
   * portfolio entries) carries a small "Sample" mark, and the enquiry form says
   * that it is not yet connected. Set to false once real content and the
   * backend are in place.
   */
  preview: true,

  phone: { display: "+91 96261 62662", href: "tel:+919626162662" },
  /**
   * The floating WhatsApp button. `number` is the full international number with
   * no "+", spaces or dashes; `message` is what a visitor's chat starts with.
   */
  whatsapp: {
    number: "919626162662",
    message: "Hello Aaliya Mindfulness Center, I would like to book a consultation.",
  },
  /** Not supplied yet. Add an address here and it appears in the footer and contact page. */
  email: null as string | null,
  address: {
    lines: ["Aaliya Mindfulness Center", "Theekathir, Milakaranai", "Madurai, Tamil Nadu"],
    city: "Madurai",
    region: "Tamil Nadu",
    country: "IN",
    mapQuery: "Aaliya Mindfulness Center, Theekathir, Milakaranai, Madurai, Tamil Nadu",
  },
  /** Not supplied yet. */
  hours: { text: "Consultations by appointment", placeholder: true },
  /** Not supplied yet. Entries appear in the footer when added: { label, href }. */
  socials: [] as { label: string; href: string }[],

  vision:
    "To become a leading center for mental wellness and mindfulness, fostering emotionally resilient individuals and healthier communities.",
} as const;

export const navigation = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Gallery", href: "/gallery" },
  { label: "Blogs", href: "/blogs" },
  { label: "Portfolio", href: "/portfolio" },
  { label: "Contact", href: "/contact" },
] as const;

type WithWhatsApp = { whatsapp: { number: string; message: string } };
type WithAddress = { address: { mapQuery: string; mapUrl?: string } };

/** A link that opens a WhatsApp chat with the center, with the opening message filled in. */
export function whatsappUrl(settings: WithWhatsApp = site, message: string = settings.whatsapp.message) {
  return `https://wa.me/${settings.whatsapp.number}?text=${encodeURIComponent(message)}`;
}

/**
 * The map shown on the Contact page. With a point from the Google Maps link set
 * in the panel (see mapPlace in src/lib/map.ts) the map opens on that exact
 * place; without one it searches for the address.
 */
export function mapEmbedUrl(settings: WithAddress = site, place?: string | null) {
  const query = place ? `${place}&z=16` : encodeURIComponent(settings.address.mapQuery);
  return `https://www.google.com/maps?q=${query}&output=embed`;
}

/** The center on Google Maps: the link set in the admin panel, or a search for the address. */
export function mapLinkUrl(settings: WithAddress = site) {
  return settings.address.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address.mapQuery)}`;
}
