import type { Metadata } from "next";
import { EnquiryPage } from "@/admin/dashboard";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "Enquiry" };

export default function Page() {
  return <EnquiryPage />;
}
