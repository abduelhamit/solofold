import { test as base, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

const file = process.env.PAGE_FILE;
if (!file) throw new Error("PAGE_FILE is not set");
export const pageUrl = pathToFileURL(file).href;

// Every test fails if the Page logs a console error or throws.
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
      await use(errors);
      expect(errors, "console errors / uncaught exceptions").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
