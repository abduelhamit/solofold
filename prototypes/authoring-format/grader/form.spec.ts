import { test, expect, pageUrl } from "./fixture";
import type { Page } from "@playwright/test";


// getByLabel reads a wrapping <label>'s textContent, which includes the <option>s; the accessible name doesn't.
const f = (p: Page, l: string) => (l === "Plan" ? p.getByRole("combobox", { name: l, exact: true }) : p.getByLabel(l, { exact: true }));
const btn = (p: Page, n: string) => p.getByRole("button", { name: n, exact: true });
const h2 = (p: Page, n: string) => p.getByRole("heading", { level: 2, name: n });
const describedBy = async (p: Page, label: string) => {
  const ids = (await f(p, label).getAttribute("aria-describedby")) ?? "";
  const texts = await Promise.all(ids.split(/\s+/).filter(Boolean).map((id) => p.locator(`[id="${id}"]`).innerText()));
  return texts.join(" ");
};
const toStep2 = async (p: Page) => {
  await f(p, "Email").fill("ada@example.com");
  await f(p, "Password").fill("hunter2hunter2");
  await btn(p, "Next").click();
  await expect(h2(p, "Profile")).toBeVisible();
};

test.beforeEach(async ({ page }) => page.goto(pageUrl));

test("step 1 layout", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: "Sign up" })).toBeVisible();
  await expect(page.getByText(/Step 1 of 3/)).toBeVisible();
  await expect(h2(page, "Account")).toBeVisible();
  await expect(f(page, "Full name")).toHaveCount(0);
});

test("step 1 validation", async ({ page }) => {
  await f(page, "Email").fill("ada@example");
  await f(page, "Password").fill("short");
  await btn(page, "Next").click();
  await expect(h2(page, "Account")).toBeVisible();
  await expect(f(page, "Email")).toHaveAttribute("aria-invalid", "true");
  await expect(f(page, "Password")).toHaveAttribute("aria-invalid", "true");
  expect(await describedBy(page, "Email")).toContain("Enter a valid email address.");
  expect(await describedBy(page, "Password")).toContain("Password must be at least 8 characters.");

  await f(page, "Email").fill("ada@example.com");
  await btn(page, "Next").click();
  await expect(h2(page, "Account")).toBeVisible();
  expect(await f(page, "Email").getAttribute("aria-invalid")).not.toBe("true");
  await expect(page.getByText("Enter a valid email address.")).toHaveCount(0);
  await expect(f(page, "Password")).toHaveAttribute("aria-invalid", "true");

  for (const bad of ["@example.com", "ada@@example.com", "ada@.com", "ada@example."]) {
    await f(page, "Email").fill(bad);
    await btn(page, "Next").click();
    await expect(f(page, "Email"), bad).toHaveAttribute("aria-invalid", "true");
  }
});

test("step 2 validation, plan and back keeps values", async ({ page }) => {
  await toStep2(page);
  await expect(page.getByText(/Step 2 of 3/)).toBeVisible();
  await expect(f(page, "Email")).toHaveCount(0);
  await expect(f(page, "Plan")).toHaveValue(/free/i);
  await f(page, "Full name").fill("   ");
  await btn(page, "Next").click();
  await expect(h2(page, "Profile")).toBeVisible();
  await expect(f(page, "Full name")).toHaveAttribute("aria-invalid", "true");
  expect(await describedBy(page, "Full name")).toContain("Enter your name.");

  await f(page, "Full name").fill("Ada Lovelace");
  await f(page, "Plan").selectOption({ label: "Pro" });
  await btn(page, "Back").click();
  await expect(h2(page, "Account")).toBeVisible();
  await expect(f(page, "Email")).toHaveValue("ada@example.com");
  await expect(f(page, "Password")).toHaveValue("hunter2hunter2");
  await btn(page, "Next").click();
  await expect(f(page, "Full name")).toHaveValue("Ada Lovelace");
  await expect(f(page, "Plan").locator("option:checked")).toHaveText("Pro");
});

test("review and create account", async ({ page }) => {
  await toStep2(page);
  await f(page, "Full name").fill("Ada Lovelace");
  await f(page, "Plan").selectOption({ label: "Team" });
  await btn(page, "Next").click();
  await expect(h2(page, "Review")).toBeVisible();
  await expect(page.getByText(/Step 3 of 3/)).toBeVisible();
  const body = await page.locator("body").innerText();
  expect(body).toContain("ada@example.com");
  expect(body).toContain("Ada Lovelace");
  expect(body).toContain("Team");
  expect(body).not.toContain("hunter2hunter2");
  await btn(page, "Back").click();
  await expect(f(page, "Full name")).toHaveValue("Ada Lovelace");
  await btn(page, "Next").click();
  await btn(page, "Create account").click();
  await expect(h2(page, "Welcome, Ada Lovelace!")).toBeVisible();
  await expect(btn(page, "Create account")).toHaveCount(0);
});
