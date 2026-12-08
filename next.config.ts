import type { NextConfig } from "next";

const COMMON_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const DENY_FRAME_HEADERS = [{ key: "X-Frame-Options", value: "DENY" }];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  serverExternalPackages: ["pg", "bcryptjs", "ioredis"],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      { source: "/(.*)", headers: COMMON_SECURITY_HEADERS },
      { source: "/superman", headers: DENY_FRAME_HEADERS },
      { source: "/superman/:path*", headers: DENY_FRAME_HEADERS },
      { source: "/agency", headers: DENY_FRAME_HEADERS },
      { source: "/agency/:path*", headers: DENY_FRAME_HEADERS },
      { source: "/dashboard", headers: DENY_FRAME_HEADERS },
      { source: "/dashboard/:path*", headers: DENY_FRAME_HEADERS },
      { source: "/login", headers: DENY_FRAME_HEADERS },
      { source: "/register", headers: DENY_FRAME_HEADERS },
      {
        source: "/uploads/:path*",
        headers: [
          { key: "Content-Disposition", value: "attachment" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
