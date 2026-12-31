import { defineConfig } from "@playwright/test";

// The page in a real browser. It is the built one, so "npm run test:browser" builds it first.
const patience = process.env.CI ? 3 : 1; // a computer at GitHub is slow now and then, and sometimes it stands still for a while
export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  workers: 4,
  timeout: 40_000 * patience,
  expect: { timeout: 7_000 * patience },
  reporter: "list",
  use: { viewport: { width: 1200, height: 830 }, trace: "retain-on-failure" },
  projects: [
    { name: "chrome", use: { browserName: "chromium" } },
    { name: "safari", use: { browserName: "webkit" }, grep: /on a phone|a finger|of a Mac/ }, // every iPhone has this one, whatever stands on its icon
  ],
});
