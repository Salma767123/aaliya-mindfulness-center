import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetPage } from "@/admin/auth-pages";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ResetPage />
    </Suspense>
  );
}
