import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    formats: ["image/avif", "image/webp"],
    // 90 is for the home hero's central figure, which is looked at closely
    qualities: [75, 90],
    // pictures uploaded from the admin panel are kept in Vercel Blob storage
    remotePatterns: [{ protocol: "https", hostname: "**.public.blob.vercel-storage.com" }],
  },
  // the Postgres driver and the image library run as they are, not bundled
  serverExternalPackages: ["pg", "sharp", "nodemailer"],
  // The Videos page became the Gallery (photos and videos). Old links and bookmarks still arrive.
  async redirects() {
    return [
      { source: "/videos", destination: "/gallery", permanent: true },
      { source: "/admin/gallery", destination: "/admin/gallery/photos", permanent: false },
      { source: "/admin/videos", destination: "/admin/gallery/videos", permanent: false },
      { source: "/admin/videos/edit", destination: "/admin/gallery/videos/edit", permanent: false },
    ];
  },
  // sent with every response; the admin area adds its own stricter set in src/proxy.ts
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
