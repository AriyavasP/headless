import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  trailingSlash: true,
  poweredByHeader: false,
  // Lets the dev server be reached through an ngrok tunnel (OAuth tests need a public URL).
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app", "*.ngrok.app"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=15552000",
                },
              ]
            : []),
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/my-account",
        destination: "/account/",
        permanent: true,
      },
      {
        source: "/customer-services",
        destination: "/customerservice/",
        permanent: true,
      },
      {
        source: "/blogs/category/:path*",
        destination: "/blogs/",
        permanent: true,
      },
      {
        source: "/blogs/tag/:path*",
        destination: "/blogs/",
        permanent: true,
      },
      {
        source: "/product-tag/:slug",
        destination: "/product-brand/:slug/",
        permanent: true,
      },
    ];
  },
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
