/**
 * The site's settings as the pages use them: the built-in defaults, overlaid with
 * whatever the administrator has saved, and the public address from the environment.
 */
import { defaultSite } from "@/content/defaults";
import type { SiteSettings } from "@/types/content";
import { env } from "../env";

export function mergeSite(saved: Partial<SiteSettings> | null | undefined): SiteSettings {
  const value = saved ?? {};
  return {
    ...defaultSite,
    ...value,
    phone: { ...defaultSite.phone, ...value.phone },
    whatsapp: { ...defaultSite.whatsapp, ...value.whatsapp },
    address: { ...defaultSite.address, ...value.address },
    hours: { ...defaultSite.hours, ...value.hours },
    footer: { ...defaultSite.footer, ...value.footer },
    socials: Array.isArray(value.socials) ? value.socials : defaultSite.socials,
    // the address comes from the deployment, not from the database
    url: env.siteUrl,
  };
}
