import { Suspense } from "react";
import type { Metadata } from "next";
import { ForgotPage } from "@/admin/auth-pages";

export const metadata: Metadata = { title: "Forgotten password" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ForgotPage />
    </Suspense>
  );
}
