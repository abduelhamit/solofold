import { test, expect, pageUrl } from "./fixture";
import type { Page } from "@playwright/test";
import products from "../tasks/data/products.json" with { type: "json" };


type P = (typeof products)[number];
const total = products.length;
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const bodyRows = (p: Page) => p.locator("tbody tr");
const col = async (p: Page, i: number) => (await bodyRows(p).locator(`:is(td,th):nth-child(${i + 1})`).allInnerTexts()).map((s) => s.trim());
// The task asks for a button "labeled with the column name"; a sort indicator after it ("Price ▲") is fine.
const sortBtn = (p: Page, n: string) => p.getByRole("button", { name: new RegExp(`^\\s*${n}(?![\\w])`) });
const header = (p: Page, n: string) => p.locator("th").filter({ has: sortBtn(p, n) });
// getByLabel reads a wrapping <label>'s textContent, which includes the <option>s; the accessible name doesn't.
const category = (p: Page) => p.getByRole("combobox", { name: "Category", exact: true });
const status = (p: Page) => p.getByText(/Showing \d+ of \d+ products/);

test.beforeEach(async ({ page }) => page.goto(pageUrl));

test("renders all rows in file order with formatting", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
  await expect(bodyRows(page)).toHaveCount(total);
  const heads = (await page.locator("thead th").allInnerTexts()).map((s) => s.trim());
  expect(heads).toEqual(["Name", "Category", "Price", "Stock"]);
  expect(await col(page, 0)).toEqual(products.map((p) => p.name));
  expect(await col(page, 2)).toEqual(products.map((p) => usd(p.price)));
  expect(await col(page, 3)).toEqual(products.map((p) => String(p.stock)));
  await expect(status(page)).toHaveText(new RegExp(`Showing ${total} of ${total} products`));
  for (const n of ["Name", "Category", "Price", "Stock"])
    expect([null, "none"]).toContain(await header(page, n).getAttribute("aria-sort"));
});

test("sorts numerically and toggles direction", async ({ page }) => {
  const btn = sortBtn(page, "Price");
  await btn.click();
  await expect(header(page, "Price")).toHaveAttribute("aria-sort", "ascending");
  const asc = [...products].sort((a, b) => a.price - b.price).map((p) => usd(p.price));
  expect(await col(page, 2)).toEqual(asc);
  await btn.click();
  await expect(header(page, "Price")).toHaveAttribute("aria-sort", "descending");
  expect(await col(page, 2)).toEqual([...asc].reverse());
  await sortBtn(page, "Stock").click();
  await expect(header(page, "Stock")).toHaveAttribute("aria-sort", "ascending");
  expect([null, "none"]).toContain(await header(page, "Price").getAttribute("aria-sort"));
  const stock = (await col(page, 3)).map(Number);
  expect(stock).toEqual([...stock].sort((a, b) => a - b));
});

test("sorts text columns", async ({ page }) => {
  await sortBtn(page, "Name").click();
  expect(await col(page, 0)).toEqual(products.map((p) => p.name).sort((a, b) => a.localeCompare(b)));
  await sortBtn(page, "Name").click();
  expect(await col(page, 0)).toEqual(products.map((p) => p.name).sort((a, b) => b.localeCompare(a)));
});

test("search and category filters combine", async ({ page }) => {
  const cats = [...new Set(products.map((p) => p.category))].sort();
  const options = (await category(page).locator("option").allInnerTexts()).map((s) => s.trim());
  expect(options).toEqual(["All categories", ...cats]);

  await page.getByLabel("Search", { exact: true }).fill("LAMP");
  const lamps = products.filter((p) => /lamp/i.test(p.name));
  await expect(bodyRows(page)).toHaveCount(lamps.length);
  await expect(status(page)).toHaveText(new RegExp(`Showing ${lamps.length} of ${total} products`));

  await page.getByLabel("Search", { exact: true }).fill("");
  await category(page).selectOption({ label: "Furniture" });
  const furn = products.filter((p) => p.category === "Furniture");
  await expect(bodyRows(page)).toHaveCount(furn.length);
  expect(await col(page, 0)).toEqual(furn.map((p) => p.name));

  const word = furn[0]!.name.split(" ")[0]!.toLowerCase();
  await page.getByLabel("Search", { exact: true }).fill(word);
  const both = furn.filter((p: P) => p.name.toLowerCase().includes(word));
  await expect(bodyRows(page)).toHaveCount(both.length);
});

test("shows empty state", async ({ page }) => {
  await page.getByLabel("Search", { exact: true }).fill("zzzz-nothing");
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toHaveText(/No products match/);
  await expect(status(page)).toHaveText(new RegExp(`Showing 0 of ${total} products`));
});
