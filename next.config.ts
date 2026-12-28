import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer", "bcryptjs"],
  eslint: { ignoreDuringBuilds: true },
  // Lets a production build run next to a running dev server (NEXT_DIST_DIR=.next-build npm run build)
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
