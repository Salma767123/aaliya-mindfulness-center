import { SiteShell } from "@/components/layout/site-shell";

/** The public website: every page here gets the header, footer and the rest of the site's chrome. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteShell>{children}</SiteShell>;
}
