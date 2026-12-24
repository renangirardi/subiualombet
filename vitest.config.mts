import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    pool: "forks",
    setupFiles: ["./vitest.setup.ts"],
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["{app,lib,styles,testing,scripts}/**/*.test.{ts,mts}"],
          exclude: ["**/*.db.test.ts"],
          // Lets a test fake Next's request scope for the library's cookie plugin.
          server: { deps: { inline: ["better-auth"] } },
        },
      },
      {
        // Real Postgres, shared by these files, so they run one at a time.
        extends: true,
        test: {
          name: "database",
          environment: "node",
          include: ["{app,lib,testing}/**/*.db.test.ts"],
          globalSetup: ["./testing/testDatabaseSetup.ts"],
          // As in `node`: the end-to-end suites drive the cookie plugin.
          server: { deps: { inline: ["better-auth"] } },
          fileParallelism: false,
          sequence: { groupOrder: 1 },
        },
      },
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["{app,components,hooks}/**/*.test.tsx"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts"],
      exclude: ["lib/db/generated/**", "**/*.test.ts"],
      thresholds: {
        // Never lower by hand: the run rewrites it upward (Ops/Infra Guild,
        // "Regression gates"). The Testing/QA floor is 80.
        lines: 99,
        autoUpdate: (value: number) => Math.floor(value),
      },
    },
  },
});
