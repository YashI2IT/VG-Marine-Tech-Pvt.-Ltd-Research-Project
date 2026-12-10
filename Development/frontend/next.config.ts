import type { NextConfig } from "next";
import path from "path";

const isDev = process.env.NODE_ENV !== "production";

function resolveApiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:3001";
  }
}

const apiOrigin = resolveApiOrigin();

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval' " : ""}https://checkout.razorpay.com https://api.razorpay.com https://*.sentry-cdn.com`,
  `connect-src 'self' ${apiOrigin} ${isDev ? "http://localhost:* http://127.0.0.1:* ws://localhost:* " : ""}https://api.razorpay.com https://lumberjack.razorpay.com https://*.sentry.io wss:`,
  "img-src 'self' https: data: blob:",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline' https:",
  "font-src 'self' https: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "X-DNS-Prefetch-Control",
    value: "off",
  },
  {
    key: "Permissions-Policy",
    value:
      'accelerometer=(self "https://*.razorpay.com" "https://*.sentry-cdn.com"), gyroscope=(self "https://*.razorpay.com" "https://*.sentry-cdn.com"), magnetometer=(self "https://*.razorpay.com" "https://*.sentry-cdn.com"), camera=(), microphone=(), geolocation=()',
  },
  {
    key: "Content-Security-Policy",
    value: cspDirectives,
  },
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    agentUpgrade: "security",
  },
  outputFileTracingRoot: path.resolve(__dirname),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_INTERNAL_URL || "http://localhost:3001";
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
