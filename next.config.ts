import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  trailingSlash: true,
  poweredByHeader: false,
  // Lets the dev server be reached through an ngrok tunnel (OAuth tests need a public URL).
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app", "*.ngrok.app"],
  async rewrites() {
    const publicUrl = (process.env.PUBLIC_URL ?? "").trim();
    const wooBase = (process.env.WOOCOMMERCE_BASE_URL ?? "").trim();
    if (!publicUrl || !wooBase) return [];
    const base = wooBase.replace(/\/$/, "");
    return [
      {
        source: "/wp-content/:path*",
        destination: `${base}/wp-content/:path*`,
      },
    ];
  },
};

export default nextConfig;
