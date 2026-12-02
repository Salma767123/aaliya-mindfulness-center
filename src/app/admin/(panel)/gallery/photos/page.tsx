import type { Metadata } from "next";
import { ResourceList } from "@/admin/resource-screens";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "Gallery: photos" };

export default function Page() {
  return <ResourceList resource="gallery-images" />;
}
