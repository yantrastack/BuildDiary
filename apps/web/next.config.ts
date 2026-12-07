import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@site/db", "@site/ai"],
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  images: { unoptimized: true },
};
export default config;
