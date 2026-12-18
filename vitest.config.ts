import path from "path";
import { defineConfig } from "vitest/config";

const databaseUrl = `file:${path.resolve(__dirname, "prisma/test.db")}`;

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      DATABASE_URL: databaseUrl,
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
