import type { Metadata } from "next";
import { EnquiriesPage } from "@/admin/dashboard";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
  return <EnquiriesPage />;
}
