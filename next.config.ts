import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer", "bcryptjs"],
  eslint: { ignoreDuringBuilds: true },
  // Lets a production build run next to a running dev server (NEXT_DIST_DIR=.next-build npm run build)
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
