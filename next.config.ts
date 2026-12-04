import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native/wasm packages used for local OCR run straight from node_modules instead of being bundled.
  serverExternalPackages: ["@napi-rs/canvas", "tesseract.js", "unpdf"],
  // Every page here is per-user and dynamic, so Cache Components is left off.
  experimental: {
    serverActions: { bodySizeLimit: "26mb" }, // report uploads up to 25 MB
  },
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
