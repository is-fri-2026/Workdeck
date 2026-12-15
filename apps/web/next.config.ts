import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Claude.md is the only rules file for coding agents.
  agentRules: false,
  // Writes a self-contained server to .next/standalone for the Docker
  // image (apps/web/Dockerfile). Vercel builds its own way and ignores it.
  output: "standalone",
  // The monorepo root, so the standalone server also gets the packages
  // that pnpm hoisted to the root node_modules.
  outputFileTracingRoot: path.join(__dirname, "../.."),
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
