import { test as base, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

const file = process.env.PAGE_FILE;
if (!file) throw new Error("PAGE_FILE is not set");
export const pageUrl = pathToFileURL(file).href;

// Every test fails if any page of the context (deep-link tabs included) logs a console error or throws.
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on("weberror", (e) => errors.push(`pageerror: ${e.error().message}`));
      context.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
      await use(errors);
      expect(errors.length, `console errors / uncaught exceptions: ${errors.join(" ; ")}`).toBe(0);
    },
    { auto: true },
  ],
});
export { expect };
