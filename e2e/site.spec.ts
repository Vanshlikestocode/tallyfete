import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const clean = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const errors: string[] = [], outside: string[] = [];
test.beforeEach(async ({ page, baseURL }) => {
  errors.length = outside.length = 0;
  page.on("console", (m) => m.type() === "error" && errors.push(m.text())); page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (!r.url().startsWith(baseURL!) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); if (r.method() !== "GET") outside.push(`${r.method()} ${r.url()}`); });
});
test.afterEach(() => { expect(errors).toEqual([]); expect(outside).toEqual([]); });

async function fill(page: Page, file: { name: string; mimeType: string; buffer: Buffer } | string, income = "64428") {
  await page.locator("input[type=file]").setInputFiles(file);
  await page.getByLabel("Trust or unincorporated association").check();
  await page.getByLabel("First day of the year").fill("2025-04-01"); await page.getByLabel("Last day of the year").fill("2026-03-31");
  await page.getByLabel(/Gross income/).fill(income);
  await page.getByRole("button", { name: "Check the accounts" }).click();
}

for (const path of ["/", "/check", "/method"]) test(`${path} is accessible and fits`, async ({ page }) => { await page.goto(path); await page.waitForTimeout(2600); await fits(page); await clean(page); });

test("home to demo results", async ({ page }) => {
  await page.goto("/"); await page.getByRole("link", { name: "Try an invented charity" }).click();
  await expect(page.getByRole("heading", { name: "Harrowmere Open Door.pdf" })).toBeFocused();
  await expect(page.getByText("This charity is invented.")).toBeVisible();
  await expect(page.getByText(/shows £53,888, but the lines above add to £53,618/)).toBeVisible();
  await page.getByRole("button", { name: "Page 3" }).first().click(); await expect(page.getByText("Page 3 of 4")).toBeVisible();
  await page.getByRole("button", { name: /^Needs fixing: Column totals/ }).first().click();
  await page.getByLabel(/Your note on: Column totals/).first().fill("Treasurer to correct");
  await page.waitForTimeout(800); await fits(page); await clean(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Accounts check: working paper")).toBeVisible(); await expect(page.locator(".print-only").getByText("Needs fixing. Treasurer to correct")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("button", { name: "Check another" }).click(); await expect(page.getByRole("heading", { name: "Check accounts" })).toBeVisible();
});
test("accruals demo", async ({ page }) => {
  await page.goto("/check"); await page.getByRole("button", { name: /Accruals/ }).click();
  await expect(page.getByText(/accruals, SORP 2026/)).toBeVisible(); await expect(page.getByRole("heading", { name: "The right SORP" })).toBeVisible(); await clean(page);
});
test("your own file, by keyboard where it counts", async ({ page }) => {
  await page.goto("/check"); await fill(page, "public/demo/rp.pdf", "£64,428");
  await expect(page.getByRole("heading", { name: "rp.pdf" })).toBeFocused(); await expect(page.getByText("This charity is invented.")).toHaveCount(0);
  await page.keyboard.press("Tab"); await expect(page.locator(":focus")).toBeVisible();
});
test("asks for what's missing", async ({ page }) => {
  await page.goto("/check"); await page.getByRole("button", { name: "Check the accounts" }).click();
  const alert = page.locator("main [role=alert]"); await expect(alert).toBeFocused(); await expect(alert).toContainText("Choose the accounts PDF"); await clean(page);
});
const bad: [string, Buffer, RegExp][] = [
  ["empty", Buffer.from(""), /isn't a PDF/], ["word", Buffer.from("PK\x03\x04 a word file"), /isn't a PDF/],
  ["broken", Buffer.from("%PDF-1.7\nrubbish"), /couldn't be opened/], ["cut short", readFileSync("public/demo/rp.pdf").subarray(0, 900), /couldn't be opened|Couldn't read/],
  ["huge", Buffer.alloc(26 * 1024 * 1024, 65), /over 25 MB/],
];
for (const [n, buffer, msg] of bad) test(`bad file: ${n}`, async ({ page }) => { await page.goto("/check"); await fill(page, { name: "x.pdf", mimeType: "application/pdf", buffer }); await expect(page.locator("main [role=alert]")).toContainText(msg); });
test("a scan says it couldn't be read", async ({ page, browser }) => {
  const p = await browser.newPage(); await p.setContent("<svg width=400 height=400><rect width=400 height=400 fill=gray /></svg>"); const buffer = await p.pdf(); await p.close();
  await page.goto("/check"); await fill(page, { name: `${"long".repeat(60)}.pdf`, mimeType: "application/pdf", buffer });
  await expect(page.locator("main [role=alert]")).toContainText("probably a scan"); await fits(page);
});
test("the browser refuses to send the file elsewhere", async ({ page }) => {
  await page.goto("/check");
  expect(await page.evaluate(() => fetch("https://example.com", { method: "POST", body: "x" }).then(() => "sent", () => "blocked"))).toBe("blocked");
  errors.length = outside.length = 0;
});
test("unknown page", async ({ page }) => { await page.goto("/nope"); await expect(page.getByText("That page doesn't exist").or(page.getByText("That page doesn’t exist"))).toBeVisible(); errors.length = 0; });
