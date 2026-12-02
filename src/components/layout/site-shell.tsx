import { Suspense, type ReactNode } from "react";
import { getSite } from "@/lib/api";
import { Cursor } from "./cursor";
import { Footer } from "./footer";
import { Header } from "./header";
import { Preloader } from "./preloader";
import { Providers } from "./providers";
import { SiteProvider } from "./site-context";
import { SkipLink } from "./skip-link";
import { WhatsAppButton } from "./whatsapp-button";

/**
 * Runs before first paint. Plays the preloader on the first full load of a
 * session (never for reduced-motion visitors) and marks it done afterwards so
 * later in-app navigations start their hero animations straight away.
 */
const introScript = `(function(){try{var d=document.documentElement;var r=window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(!r&&!sessionStorage.getItem('amc-intro')){d.setAttribute('data-intro','play');sessionStorage.setItem('amc-intro','1');setTimeout(function(){d.setAttribute('data-intro','done')},2900)}else{d.setAttribute('data-intro','done')}}catch(e){}})();`;

/**
 * Everything that surrounds a public page: preloader, header, footer, the
 * WhatsApp button and the custom cursor, with the website settings made
 * available to all of them. Used by the site layout and by the 404 page.
 */
export async function SiteShell({ children }: { children: ReactNode }) {
  const site = await getSite();

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: site.name,
    description: site.description,
    slogan: site.tagline,
    url: site.url,
    telephone: site.phone.display,
    ...(site.email ? { email: site.email } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.lines[1] ?? site.address.lines[0] ?? "",
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      addressCountry: site.address.country,
    },
    ...(site.socials.length ? { sameAs: site.socials.map((social) => social.href) } : {}),
  };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: introScript }} />
      {/* "<" is escaped so that nothing typed into a setting can close the script element */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <Preloader />
      <SkipLink />
      <SiteProvider site={site}>
        <Providers>
          {/* Header reads the current path; the boundary keeps unknown dynamic paths from blocking the shell. */}
          <Suspense fallback={null}>
            <Header />
          </Suspense>
          {children}
          <Footer />
          <WhatsAppButton />
          <Cursor />
        </Providers>
      </SiteProvider>
    </>
  );
}
