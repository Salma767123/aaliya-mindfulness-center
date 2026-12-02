import type { Metadata } from "next";

/**
 * The admin panel. It shares the document shell (fonts, stylesheet) with the
 * website but none of its chrome, and it is never indexed by search engines.
 */
export const metadata: Metadata = {
  title: { default: "Admin panel", template: "%s | Admin panel" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
