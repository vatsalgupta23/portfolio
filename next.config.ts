import type { NextConfig } from "next";
import { pageExtensions } from "./src/security/fixtures";

const nextConfig: NextConfig = {
  // Test fixture pages (*.e2e.tsx) are only part of builds made with E2E=1.
  pageExtensions: pageExtensions(process.env),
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
