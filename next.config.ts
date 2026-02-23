import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Consenti al telefono (stessa LAN) di caricare risorse quando si apre l’app via IP (es. QR)
  allowedDevOrigins: process.env.NODE_ENV === "development" ? ["*"] : undefined,
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ignored: ["**/node_modules", "**/.git", "**/data/**"],
      };
    }
    return config;
  },
};

export default nextConfig;
