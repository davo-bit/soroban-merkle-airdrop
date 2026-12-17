import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Resolve the workspace SDK package to its source so Vitest can
      // transform it without requiring a prior `pnpm build` in the sdk package.
      "@soroban-merkle-airdrop/sdk": path.resolve(
        __dirname,
        "../sdk/src/index.ts"
      ),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
