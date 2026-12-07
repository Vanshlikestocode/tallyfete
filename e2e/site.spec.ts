import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const clean = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const errors: string[] = [], outside: string[] = [];
test.beforeEach(async ({ page, baseURL }) => {
  errors.length = outside.length = 0;
  page.on("console", (m) => m.type() === "error" && errors.push(m.text())); page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (!r.url().startsWith(baseURL!) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); if (!["GET", "HEAD"].includes(r.method())) outside.push(`${r.method()} ${r.url()}`); });
});
test.afterEach(() => { expect(errors).toEqual([]); expect(outside).toEqual([]); });

type Upload = { name: string; mimeType: string; buffer: Buffer } | string;
const choose = (page: Page, file: Upload) => page.locator("input[type=file]").first().setInputFiles(file);

test("home: swap a digit, get caught, put it right", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Swap two digits" }).click();
  await expect(page.getByText(/"Total payments" \(total\) shows £53,618, but the lines above add to £53,528/)).toBeVisible();
  await page.getByRole("button", { name: "Put it right" }).click(); await expect(page.getByText("All the sums agree. For now.")).toBeVisible();
  await page.getByText("Choose a figure").focus(); await page.keyboard.press("Enter"); await page.getByRole("button", { name: /^Repairs/ }).focus(); await page.keyboard.press("Enter");
  await expect(page.getByText("Caught.")).toBeVisible(); await clean(page);
});
test("home: tapping a flag in the scene", async ({ page }) => {
  await page.goto("/"); await expect(page.locator("canvas.opacity-100")).toHaveCount(1, { timeout: 20_000 }); await page.waitForTimeout(1500);
  const s = page.viewportSize()!; await page.mouse.click(s.width * 0.5, s.height * (s.width < 500 ? 0.17 : 0.53)); await expect(page.getByText("Caught.")).toBeVisible();
});
test("home: scroll story, and a file carried into the check", async ({ page }) => {
  await page.goto("/"); await page.waitForTimeout(1500);
  for (const [q, t] of [[0.3, "Every column, added up."], [0.62, "And it spots the gaps."], [1, "You decide. You sign."]] as const) {
    await page.evaluate((q) => { const f = document.querySelector<HTMLElement>(".fete")!; scrollTo({ top: q * (f.offsetHeight - innerHeight), behavior: "instant" }); }, q);
    await expect(page.getByRole("heading", { name: t })).toBeVisible(); await page.waitForTimeout(1500); await fits(page); await clean(page);
  }
  await choose(page, "public/demo/rp.pdf"); await expect(page.getByRole("heading", { name: "Is this right?" })).toBeFocused();
});
test("home works with reduced motion and without WebGL", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) { return /webgl/.test(t) ? null : (g as (...x: unknown[]) => unknown).call(this, t, ...r); } as typeof g; });
  await page.goto("/"); await page.waitForTimeout(1500); await page.getByRole("button", { name: "Swap two digits" }).click(); await expect(page.getByText("Caught.")).toBeVisible(); errors.length = 0;
});

for (const path of ["/", "/check", "/method"]) test(`${path} is accessible and fits`, async ({ page }) => { await page.goto(path); await page.waitForTimeout(2600); await fits(page); await clean(page); });

test("home to demo results", async ({ page }) => {
  await page.goto("/check"); await page.getByRole("button", { name: "Receipts and payments" }).click();
  await expect(page.getByRole("heading", { name: "Harrowmere Open Door.pdf" })).toBeFocused();
  await expect(page.getByText("This charity is invented.")).toBeVisible();
  await expect(page.getByRole("paragraph").filter({ hasText: /shows £53,888, but the lines above add to £53,618/ })).toBeVisible();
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
  await expect(page.getByText(/accruals, SORP 2026/)).toBeVisible(); await expect(page.getByRole("heading", { name: "The right SORP" })).toBeVisible(); await page.waitForTimeout(1200); await clean(page);
});
test("your own file: the answers are read for you", async ({ page }) => {
  await page.goto("/check"); await choose(page, "public/demo/rp.pdf"); await expect(page.getByRole("heading", { name: "Is this right?" })).toBeFocused();
  await expect(page.getByLabel("Last day of the year")).toHaveValue("2026-03-31"); await expect(page.getByLabel(/Gross income/)).toHaveValue("64428"); await clean(page); await fits(page);
  await page.getByLabel(/Gross income/).fill("£64,428"); await page.getByRole("button", { name: "Check the accounts" }).click();
  await expect(page.getByRole("heading", { name: "rp.pdf" })).toBeFocused(); await expect(page.getByText("This charity is invented.")).toHaveCount(0);
  await page.keyboard.press("Tab"); await expect(page.locator(":focus")).toBeVisible();
});
test("wrong answers are explained", async ({ page }) => {
  await page.goto("/check"); await choose(page, "public/demo/rp.pdf"); await page.getByLabel(/Gross income/).fill("lots"); await page.getByLabel("Last day of the year").fill("2024-01-01"); await page.getByRole("button", { name: "Check the accounts" }).click();
  await expect(page.locator("main [role=alert]")).toBeFocused(); await clean(page);
});
test("accuracy page: press a flag", async ({ page }) => { await page.goto("/method"); await page.getByRole("button", { name: /^(Caught|Hinted|Missed): / }).first().click(); await expect(page.getByRole("status")).toContainText("(invented)"); });
const bad: [string, Buffer, RegExp][] = [
  ["empty", Buffer.from(""), /isn't a PDF/], ["word", Buffer.from("PK\x03\x04 a word file"), /isn't a PDF/],
  ["broken", Buffer.from("%PDF-1.7\nrubbish"), /couldn't be opened/], ["cut short", readFileSync("public/demo/rp.pdf").subarray(0, 900), /couldn't be opened|Couldn't read/],
  ["huge", Buffer.alloc(26 * 1024 * 1024, 65), /over 25 MB/],
];
for (const [n, buffer, msg] of bad) test(`bad file: ${n}`, async ({ page }) => { await page.goto("/check"); await choose(page, { name: "x.pdf", mimeType: "application/pdf", buffer }); await expect(page.locator("main [role=alert]")).toContainText(msg); });
test("a scan says it couldn't be read", async ({ page, browser }) => {
  const p = await browser.newPage(); await p.setContent("<svg width=400 height=400><rect width=400 height=400 fill=gray /></svg>"); const buffer = await p.pdf(); await p.close();
  await page.goto("/check"); await choose(page, { name: `${"long".repeat(60)}.pdf`, mimeType: "application/pdf", buffer });
  await expect(page.locator("main [role=alert]")).toContainText("probably a scan"); await fits(page);
});
test("the browser refuses to send the file elsewhere", async ({ page }) => {
  await page.goto("/check");
  expect(await page.evaluate(() => fetch("https://example.com", { method: "POST", body: "x" }).then(() => "sent", () => "blocked"))).toBe("blocked");
  errors.length = outside.length = 0;
});
test("unknown page", async ({ page }) => { await page.goto("/nope"); await expect(page.getByText("That page doesn't exist").or(page.getByText("That page doesn’t exist"))).toBeVisible(); errors.length = 0; });
