// The pictures shown when a page is shared, taken from the running site: node tools/og.mjs [url] [languages]
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
const url = process.argv[2] ?? "http://localhost:4322/voila";
const langs = process.argv[3]?.split(",") ?? Object.keys(JSON.parse(readFileSync("src/i18n/app.json", "utf8")));
mkdirSync("public/og", { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const lang of langs) {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, locale: lang })).newPage();
  await page.goto(`${url}/${lang === "en" ? "" : lang + "/"}?lights`);
  await page.addStyleTag({ content: "header .pick, .caret, .hero .pitch > :not(p) { visibility: hidden } .hero { padding-bottom: 40px !important } .pitch p { font-size: 1.7rem !important; max-width: none !important }" });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `public/og/${lang}.jpg`, type: "jpeg", quality: 80 });
  await page.context().close();
}
await browser.close();
