import { chromium } from "@playwright/test";
const out = process.argv[2], b = await chromium.launch();
for (const w of [375, 1440]) {
  const p = await b.newPage({ viewport: { width: w, height: w === 375 ? 812 : 900 } });
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(w, m.text())); p.on("pageerror", (e) => console.log(w, "ERR", e.message));
  for (const [n, u] of [["home", "/"], ["check", "/check"], ["method", "/method"], ["rp", "/check?demo=rp"], ["acc", "/check?demo=accruals"]]) {
    await p.goto("http://127.0.0.1:3918" + u); await p.waitForTimeout(u.includes("demo") ? 4000 : 2500);
    await p.screenshot({ path: `${out}/${n}-${w}.png` }); await p.screenshot({ path: `${out}/${n}-${w}-full.png`, fullPage: true });
    console.log(w, n, await p.evaluate(() => document.documentElement.scrollWidth), await p.locator("h1").first().textContent());
  }
  await p.close();
}
await b.close();
