import { Suspense } from "react";
import type { Metadata } from "next";
import { SetupPage } from "@/admin/auth-pages";

export const metadata: Metadata = { title: "Set up" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SetupPage />
    </Suspense>
  );
}
