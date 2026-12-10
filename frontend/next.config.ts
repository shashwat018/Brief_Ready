import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Without this, `next dev` starts no scripts when the site is opened at 127.0.0.1 or at this computer's network address.
  allowedDevOrigins: Object.values(networkInterfaces()).flatMap((list) => list ?? []).filter((i) => i.family === "IPv4").map((i) => i.address),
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
