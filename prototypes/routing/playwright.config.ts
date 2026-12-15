import { defineConfig } from "@playwright/test";

// PAGE_FILE: absolute path to the built dist/index.html under test. Opened via file://,
// because a Page must work as a standalone file.
export default defineConfig({
  testDir: "grader",
  workers: 1,
  retries: 0,
  timeout: 15_000,
  use: { browserName: "chromium", headless: true, baseURL: undefined },
});
