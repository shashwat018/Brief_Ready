import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Without this, `next dev` starts no scripts when the site is opened at 127.0.0.1 or at this computer's network address.
  allowedDevOrigins: Object.values(networkInterfaces()).flatMap((list) => list ?? []).filter((i) => i.family === "IPv4").map((i) => i.address),
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      // Nobody can show the workspace inside their own page.
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
    ],
  }],
  // Only says that a key is set, so that the page can tell visitors about Google.
  env: { GOOGLE_STEPS_IN: process.env.GEMINI_API_KEY ? "yes" : "" },
  poweredByHeader: false,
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
