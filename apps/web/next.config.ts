import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Claude.md is the only rules file for coding agents.
  agentRules: false,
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
