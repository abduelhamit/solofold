import { test, expect, pageUrl } from "./fixture";
import type { Page } from "@playwright/test";


const field = (p: Page) => p.getByLabel("New todo", { exact: true });
const add = async (p: Page, text: string) => {
  await field(p).fill(text);
  await p.getByRole("button", { name: "Add", exact: true }).click();
};
const items = (p: Page) => p.getByRole("listitem");
const status = (p: Page) => p.getByText(/^\s*\d+ items? left\s*$/);

test.beforeEach(async ({ page }) => {
  await page.goto(pageUrl);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("heading and empty state", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: "Todos" })).toBeVisible();
  await expect(items(page)).toHaveCount(0);
  await expect(status(page)).toHaveText(/0 items left/);
});

test("adds with button and Enter, trims, ignores blank, clears field", async ({ page }) => {
  await add(page, "  Buy milk  ");
  await expect(field(page)).toHaveValue("");
  await field(page).fill("Walk dog");
  await field(page).press("Enter");
  await add(page, "   ");
  await expect(items(page)).toHaveCount(2);
  await expect(page.getByRole("checkbox", { name: "Buy milk", exact: true })).toBeVisible();
  await expect(items(page).nth(1).getByRole("checkbox", { name: "Walk dog", exact: true })).toBeVisible();
  await expect(status(page)).toHaveText(/2 items left/);
});

test("toggling, singular count and filters", async ({ page }) => {
  for (const t of ["A one", "B two", "C three"]) await add(page, t);
  await page.getByRole("checkbox", { name: "B two", exact: true }).check();
  await expect(status(page)).toHaveText(/2 items left/);
  await page.getByRole("checkbox", { name: "A one", exact: true }).check();
  await expect(status(page)).toHaveText(/^\s*1 item left\s*$/);

  const btn = (n: string) => page.getByRole("button", { name: n, exact: true });
  await expect(btn("All")).toHaveAttribute("aria-pressed", "true");
  await expect(btn("Active")).toHaveAttribute("aria-pressed", "false");
  await btn("Active").click();
  await expect(btn("Active")).toHaveAttribute("aria-pressed", "true");
  await expect(btn("All")).toHaveAttribute("aria-pressed", "false");
  await expect(items(page)).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "C three", exact: true })).toBeVisible();
  await btn("Completed").click();
  await expect(btn("Completed")).toHaveAttribute("aria-pressed", "true");
  await expect(items(page)).toHaveCount(2);
  await btn("All").click();
  await expect(items(page)).toHaveCount(3);
  await page.getByRole("checkbox", { name: "A one", exact: true }).uncheck();
  await expect(status(page)).toHaveText(/2 items left/);
});

test("deletes", async ({ page }) => {
  for (const t of ["Keep", "Drop"]) await add(page, t);
  await page.getByRole("button", { name: "Delete Drop", exact: true }).click();
  await expect(items(page)).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Keep", exact: true })).toBeVisible();
});

test("persists todos and completion across reload", async ({ page }) => {
  for (const t of ["First", "Second", "Third"]) await add(page, t);
  await page.getByRole("checkbox", { name: "Second", exact: true }).check();
  await page.getByRole("button", { name: "Delete Third", exact: true }).click();
  await expect(items(page)).toHaveCount(2);
  await page.waitForTimeout(250); // no human reloads within ms of a click; lets after-paint effects persist
  await page.reload();
  await expect(items(page)).toHaveCount(2);
  await expect(items(page).nth(0).getByRole("checkbox", { name: "First", exact: true })).not.toBeChecked();
  await expect(items(page).nth(1).getByRole("checkbox", { name: "Second", exact: true })).toBeChecked();
  await expect(status(page)).toHaveText(/^\s*1 item left\s*$/);
});
