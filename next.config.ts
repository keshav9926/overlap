import type { NextConfig } from "next";

// STATIC_EXPORT=1 builds a static site for GitHub Pages (served under /overlap).
// The Email Lab then runs its browser-only fallback (DNS-over-HTTPS + patterns).
const staticExport = process.env.STATIC_EXPORT === "1";
const basePath = staticExport ? "/overlap" : "";

const nextConfig: NextConfig = {
  ...(staticExport ? { output: "export" as const, basePath, images: { unoptimized: true } } : { cacheComponents: true, partialPrefetching: true }),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
