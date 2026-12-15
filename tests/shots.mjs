// Pictures of the page at several sizes: node tests/shots.mjs <output folder> [url] [state: idle|demo|result] [widths] [languages]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const [out, url = "http://localhost:4321/voila", what = "idle", only = "", langs = "de,en"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1440, 900], [1920, 1080]]) {
  if (only && !only.split(",").includes(String(w))) continue;
  for (const lang of langs.split(",")) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, locale: lang, hasTouch: w < 700 });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log(w, lang, "page error:", e.message));
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(w, lang, m.text().slice(0, 200)));
    await page.goto(`${url}/${lang === "en" ? "" : lang + "/"}?lights`);
    if (what === "idle") {
      await page.waitForTimeout(3200);
      await page.screenshot({ path: `${out}/${w}-${lang}-hero.png` });
    }
    await page.evaluate(() => document.getElementById("stage").scrollIntoView({ behavior: "instant" }));
    await page.waitForTimeout(1500);
    if (what !== "idle") {
      await page.evaluate(() => document.querySelector("[data-watch]").click());
      if (what === "demo") await page.waitForTimeout(3800);
      else await page.waitForSelector(".stage[data-state=result]", { timeout: 30000 }), await page.waitForTimeout(800);
    }
    await page.screenshot({ path: `${out}/${w}-${lang}-${what === "idle" ? "stage" : what}.png` });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) console.log(w, lang, "wider than the screen by", wide);
    await ctx.close();
  }
}
await browser.close();
