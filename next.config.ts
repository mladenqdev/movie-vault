import type { NextConfig } from "next";
import { assertLocalEnvironment } from "./scripts/local-env.cjs";

if (process.env.VERCEL_ENV !== "production") {
  assertLocalEnvironment(process.env);
}

const nextConfig: NextConfig = {
  distDir: process.env.MOVIEVAULT_E2E === "1" ? ".next-e2e" : ".next",
  reactStrictMode: false,
  images: {
    domains: ["res.cloudinary.com", "image.tmdb.org"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        port: "",
        pathname: "/t/p/**",
      },
    ],
  },
};

export default nextConfig;
