import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  // SwiftShader renders WebGL on the CPU with every core; more than two
  // parallel 3D pages starve the Next server and page loads time out.
  workers: 2,
  // Time budget for tests that need the 3D view: SwiftShader draws the scene
  // at ~2–6 fps, below the binder's 24 fps floor, so (like any software
  // renderer) it falls back to the 2D site ~16–19 s after navigation
  // (src/binder/SlowWatch.tsx). Keep each 3D test well under ~10 s; every one
  // ends with expectStill3D() so a cut-off fails loudly.
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:3000" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Software WebGL2 so headless runs (and CI) can exercise the 3D view.
        launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
      },
    },
  ],
  webServer: {
    command: "npm run build && npm run start",
    port: 3000,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Enables the test-only fixture routes under /e2e (src/app/e2e). They are
    // checked per request, so a production server without E2E=1 404s them.
    env: { E2E: "1" },
  },
});
