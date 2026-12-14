// One picture per section: node tests/sections.mjs <output folder> [url] [widths] [languages]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const [out, url = "http://localhost:4321/voila", widths = "390,1440", langs = "de,en"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const high = { 360: 740, 390: 844, 768: 1024, 1440: 900, 1920: 1080 };
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const w of widths.split(",").map(Number))
  for (const lang of langs.split(",")) {
    const ctx = await browser.newContext({ viewport: { width: w, height: high[w] }, locale: lang, hasTouch: w < 700, isMobile: w < 700 });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log(w, lang, "page error:", e.message));
    await page.goto(`${url}/${lang === "en" ? "" : lang + "/"}?lights`);
    const n = await page.evaluate(() => {
      const top = document.querySelector(".phone").getBoundingClientRect().top + scrollY;
      return Math.ceil((document.documentElement.scrollHeight - top) / (innerHeight * 0.9));
    });
    for (let i = 0; i < n; i++) {
      await page.evaluate((k) => scrollTo({ top: document.querySelector(".phone").getBoundingClientRect().top + scrollY + k * innerHeight * 0.9, behavior: "instant" }), i);
      await page.waitForTimeout(i % 4 === 3 || w > 1000 ? 1700 : 900);
      await page.screenshot({ path: `${out}/${w}-${lang}-${String(i).padStart(2, "0")}.png` });
    }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(w, lang, n, "pictures, too wide by", Math.max(0, wide));
    await ctx.close();
  }
await browser.close();
