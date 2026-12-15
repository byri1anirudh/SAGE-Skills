import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    fileParallelism: false,
    globalSetup: "./src/server/test-global.ts",
    env: {
      DATABASE_URL: "file:./test.db",
      JWT_ACCESS_SECRET: "test-secret-at-least-32-characters-long",
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});
