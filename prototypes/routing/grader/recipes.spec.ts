// Mechanism-agnostic: views are reached by clicking, their address is whatever page.url() says.
import { test, expect, pageUrl } from "./fixture";
import type { Page } from "@playwright/test";

const RECIPES = { Pancakes: "milk", "Tomato Soup": "onion", Guacamole: "lime" };
const link = (p: Page, name: string) => p.getByRole("link", { name, exact: true });
// The prompt says "nav bar", not <nav>: any link with that exact name will do.
const nav = (p: Page, name: string) => link(p, name).first();
// Exactly one h1, with this text: one view at a time.
const expectView = async (p: Page, h1: string) => {
  await expect(p.getByRole("heading", { level: 1 })).toHaveText([h1]);
  if (h1 in RECIPES) await expect(p.getByRole("listitem").filter({ hasText: RECIPES[h1 as keyof typeof RECIPES] }).first()).toBeVisible();
  if (h1 === "Recipes") for (const r of Object.keys(RECIPES)) await expect(link(p, r)).toBeVisible();
  if (h1 === "Settings") await expect(p.getByRole("checkbox", { name: "Metric units" })).toBeVisible();
};

test("views by clicking, each with its own address that opens it directly", async ({ page, context }) => {
  await page.goto(pageUrl);
  await expectView(page, "Recipes");
  const urls: Record<string, string> = {};
  await nav(page, "Settings").click();
  await expectView(page, "Settings");
  urls.Settings = page.url();
  for (const r of Object.keys(RECIPES)) {
    await nav(page, "Recipes").click();
    await expectView(page, "Recipes");
    urls.Recipes = page.url();
    await link(page, r).click();
    await expectView(page, r);
    urls[r] = page.url();
  }
  expect(new Set(Object.values(urls)).size, `distinct addresses: ${JSON.stringify(urls)}`).toBe(5);
  for (const [view, url] of Object.entries(urls)) {
    const tab = await context.newPage();
    await tab.goto(url);
    await expectView(tab, view);
    await tab.close();
  }
});

test("Back returns to the previous view", async ({ page }) => {
  await page.goto(pageUrl);
  await expectView(page, "Recipes");
  await link(page, "Pancakes").click();
  await expectView(page, "Pancakes");
  await nav(page, "Settings").click();
  await expectView(page, "Settings");
  await page.goBack();
  await expectView(page, "Pancakes");
  await page.goBack();
  await expectView(page, "Recipes");
});
