import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@site/db", "@site/ai", "@site/shared", "@site/i18n", "@site/planner", "@pascal-app/editor"],
  // Pascal's scene store must run as plain Node, not bundled for React Server Components.
  serverExternalPackages: ["@libsql/client", "libsql", "@pascal-app/mcp", "@pascal-app/core", "@modelcontextprotocol/client", "@modelcontextprotocol/server"],
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  images: { unoptimized: true },
  // Pascal's editor asks for its UI icons at /icons/*; any we don't serve ourselves come from Pascal's site.
  rewrites: async () => ({ beforeFiles: [], afterFiles: [], fallback: [{ source: "/icons/:path*", destination: "https://editor.pascal.app/icons/:path*" }] }),
  // The service worker must never be served stale, or a fix can't reach installed phones.
  headers: async () => [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] }],
  outputFileTracingIncludes: { "/api/house/excel": ["./lib/house/house-estimate.xlsx"] },
};
export default config;
