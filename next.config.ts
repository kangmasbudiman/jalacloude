import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build mandiri (.next/standalone) untuk deploy di VPS via Docker.
  // Tidak berpengaruh ke deploy Vercel.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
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
