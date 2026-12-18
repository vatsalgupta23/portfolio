import { defineConfig, devices } from "@playwright/test";

const chromium = {
  ...devices["Desktop Chrome"],
  // Software WebGL2 so headless runs (and CI) can exercise the 3D view.
  launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
};

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  // SwiftShader renders WebGL on the CPU with every core; more than two
  // parallel 3D pages starve the Next server and page loads time out.
  workers: 2,
  // SwiftShader draws the scene at ~2–6 fps, below the binder's 24 fps floor,
  // so (like any software renderer) it falls back to the 2D site ~20–25 s
  // after navigation (src/binder/SlowWatch.tsx). 3D tests pause that watch
  // (pauseSlowWatch in e2e/binder.spec.ts) unless they are about it; those
  // run in the "serial" project. Every 3D test ends with expectStill3D().
  // CI also writes the HTML report, which the workflow uploads when e2e fails.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3000" },
  projects: [
    {
      name: "chromium",
      grepInvert: /@serial/,
      use: chromium,
    },
    {
      // Timing-sensitive tests (frame-rate fallback, a card click with that
      // watch live, a multi-frame drag, capture under the CSP, hung fonts):
      // one at a time, after every other test has finished, so nothing else
      // competes for the CPU.
      // `workers` caps this project's concurrency; `dependencies` keeps it
      // from overlapping "chromium" (a failure there skips these).
      name: "serial",
      grep: /@serial/,
      dependencies: ["chromium"],
      workers: 1,
      fullyParallel: false,
      timeout: 120_000,
      use: chromium,
    },
  ],
  webServer: {
    command: "npm run build && npm run start",
    port: 3000,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Builds and serves the test-only fixture routes under /e2e (src/app/e2e,
    // *.e2e.tsx pages); without E2E=1 they are not built at all.
    env: { E2E: "1" },
  },
});
