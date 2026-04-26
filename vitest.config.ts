import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/node/**/*.ts"],
    globals: true,
    environment: "node",
  },
});
