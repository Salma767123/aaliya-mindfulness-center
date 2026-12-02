import type { Metadata } from "next";
import { SettingsPage } from "@/admin/settings-pages";

/** Drawn in the browser once the administrator is known, so there is nothing to validate for instant navigation. */
export const instant = false;

export const metadata: Metadata = { title: "Website settings" };

export default function Page() {
  return <SettingsPage />;
}
