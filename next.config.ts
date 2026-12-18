import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keep file tracing inside this app. A wider root makes the trace step walk far enough to get killed on the host's build machine.
  outputFileTracingRoot: path.join(process.cwd()),
  outputFileTracingExcludes: {
    "*": ["node_modules/@electric-sql/pglite/**/*"],
  },
  experimental: {
    cpus: 1,
  },
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
