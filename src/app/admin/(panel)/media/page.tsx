import type { Metadata } from "next";
import { MediaLibraryPage } from "@/admin/media";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "Media library" };

export default function Page() {
  return <MediaLibraryPage />;
}
