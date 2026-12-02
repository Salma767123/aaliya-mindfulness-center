import type { Metadata } from "next";
import { ResourceEditor } from "@/admin/resource-screens";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "Blog categories: edit" };

export default function Page() {
  return <ResourceEditor resource="post-categories" />;
}
