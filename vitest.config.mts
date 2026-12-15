import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Unit tests only cover pure modules (no `server-only`, no DB, no Clerk).
    // jsdom gives them browser globals such as File, DOMParser and TextEncoder,
    // which the import pipeline (TipTap generateJSON) needs.
    environment: "jsdom",
    include: ["tests/unit/**/*.test.ts"],
    restoreMocks: true,
  },
});
