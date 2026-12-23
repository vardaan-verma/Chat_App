import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.BUILD_STANDALONE === "true" ? { output: "standalone" } : {}),
  devIndicators: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    const backendUrl = process.env.NEXT_PUBLIC_CHAT_API_URL?.trim();
    if (
      !backendUrl ||
      /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(backendUrl)
    ) {
      return [];
    }
    const clean = backendUrl.replace(/\/+$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${clean}/api/v1/:path*`,
      },
    ];
  },
};
export default nextConfig;
