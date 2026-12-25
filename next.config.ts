import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Allow the local browser to load Next dev assets when opened over the LAN.
  allowedDevOrigins: ["192.168.0.104"],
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
