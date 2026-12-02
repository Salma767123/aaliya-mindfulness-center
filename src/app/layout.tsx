import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Hanken_Grotesk, Manrope } from "next/font/google";
import { getPageSeo, getSite } from "@/lib/api";
import { shareImages } from "@/lib/seo";
import "./globals.css";

/**
 * Headings. Manrope is a plain, even sans-serif: it reads as a heading at every
 * size and sits with the body face. Nothing on the site is set in italics.
 */
const display = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

/** The "AALIYA" wordmark only, so it keeps the lettering of the center's logo. */
const wordmark = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: "500",
  display: "swap",
});

const sans = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Metadata every page starts from: the site name and description from Website
 * settings, and the home page's SEO entry as the default title. Pages add their own.
 */
export async function generateMetadata(): Promise<Metadata> {
  const [site, home] = await Promise.all([getSite(), getPageSeo("home")]);
  const defaultTitle = home.title || `${site.name} | ${site.tagline}`;
  const description = home.description || site.description;
  return {
    metadataBase: new URL(site.url),
    title: { default: defaultTitle, template: `%s | ${site.name}` },
    description,
    applicationName: site.name,
    icons: {
      icon: site.favicon?.src ?? "/brand/icon.png",
      apple: site.favicon?.src ?? "/brand/apple-icon.png",
    },
    openGraph: {
      type: "website",
      siteName: site.name,
      title: defaultTitle,
      description,
      locale: site.locale,
      images: shareImages(home.ogImage),
    },
    twitter: { card: "summary_large_image", title: defaultTitle, description },
  };
}

export const viewport: Viewport = {
  themeColor: "#053a25",
};

/**
 * The document shell shared by the public site and the admin panel: fonts and the
 * stylesheet. The site's own chrome (header, footer, preloader) is added by
 * src/app/(site)/layout.tsx, so the admin panel does not carry it.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${wordmark.variable} ${sans.variable} antialiased`} suppressHydrationWarning>
      <body className="min-h-svh font-sans">{children}</body>
    </html>
  );
}
