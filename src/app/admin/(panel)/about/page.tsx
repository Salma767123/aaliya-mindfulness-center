import type { Metadata } from "next";
import { AboutPageEditor } from "@/admin/content-pages";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "About page" };

export default function Page() {
  return <AboutPageEditor />;
}
