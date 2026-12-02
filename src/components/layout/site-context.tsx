"use client";

import { createContext, useContext, type ReactNode } from "react";
import { defaultSite } from "@/content/defaults";
import type { SiteSettings } from "@/types/content";

/**
 * The website settings (name, phone, address, preview mode and so on) for
 * Client Components. The site layout reads them once on the server and hands
 * them down here; Server Components call getSite() from src/lib/api.ts instead.
 */
const SiteContext = createContext<SiteSettings>(defaultSite);

export function SiteProvider({ site, children }: { site: SiteSettings; children: ReactNode }) {
  return <SiteContext value={site}>{children}</SiteContext>;
}

export function useSite(): SiteSettings {
  return useContext(SiteContext);
}
