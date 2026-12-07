// Screenshots of the scene. node scripts/look.mjs <out> <width> [scroll fractions...]
import { chromium } from "@playwright/test";
const [out, w, ...ps] = process.argv.slice(2), W = Number(w), b = await chromium.launch({ channel: undefined, args: ["--use-angle=metal", "--enable-gpu"] });
const p = await b.newPage({ viewport: { width: W, height: W < 500 ? 812 : W === 768 ? 1024 : 860 }, hasTouch: W < 500 });
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 600))); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto((process.env.BASE ?? "http://localhost:3917") + "/"); await p.waitForSelector("canvas.opacity-100", { timeout: 40000 }).catch(() => console.log("no scene")); await p.waitForTimeout(2500);
for (const q of ps.length ? ps : ["0", "hit", "0.3", "0.43", "0.62", "1"]) {
  if (q === "hit") { await p.getByRole("button", { name: "Swap two digits" }).click(); await p.waitForTimeout(1800); }
  else { await p.evaluate((q) => { const f = document.querySelector(".fete"); scrollTo({ top: q * (f.offsetHeight - innerHeight), behavior: "instant" }); }, Number(q)); await p.waitForTimeout(2400); }
  await p.screenshot({ path: `${out}/home-${W}-${q}.png` });
}
console.log("fps", await p.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s > 2000) r(n / 2); else requestAnimationFrame(f); }; f(); })));
await b.close();
