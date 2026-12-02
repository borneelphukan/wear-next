import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // The workspace libraries ship as source / ESM, so Next has to compile them.
  transpilePackages: ["@wear-next/ui", "@wear-next/shared"],
  reactStrictMode: true,
  devIndicators: false,
  // Lint and type-check run as separate tasks.
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    // Proxy admin API calls to the NestJS backend (same-origin, no CORS in dev).
    return [
      {
        source: "/admin/:path*",
        destination: `${backend}/admin/:path*`,
      },
    ];
  },
};

export default nextConfig;
