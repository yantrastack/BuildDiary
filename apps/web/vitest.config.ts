import { defineConfig } from "vitest/config";
import path from "node:path";
// Next keeps JSX as-is ("preserve"); tests need it compiled.
export default defineConfig({ oxc: { jsx: { runtime: "automatic" } }, resolve: { alias: { "@": path.resolve(import.meta.dirname) } }, test: { include: ["lib/**/*.test.ts"] } });
