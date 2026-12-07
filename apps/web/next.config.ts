import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@site/db", "@site/ai"],
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  images: { unoptimized: true },
  outputFileTracingIncludes: { "/api/house/excel": ["./lib/house/house-estimate.xlsx"] },
};
export default config;
