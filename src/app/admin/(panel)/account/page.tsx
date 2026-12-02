import type { Metadata } from "next";
import { AccountPage } from "@/admin/settings-pages";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "My account" };

export default function Page() {
  return <AccountPage />;
}
