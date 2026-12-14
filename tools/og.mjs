// The picture shown when the page is shared, taken from the running site: node tools/og.mjs [url]
import { chromium } from "playwright";
const url = process.argv[2] ?? "http://localhost:4322/voila";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const lang of ["de", "en"]) {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, locale: lang })).newPage();
  await page.goto(`${url}/${lang === "de" ? "de/" : ""}?lights`);
  await page.addStyleTag({ content: "header nav, .hint, .caret, .downloads { visibility: hidden } .hero { padding-bottom: 40px !important } .pitch p { font-size: 1.7rem !important; max-width: none !important }" });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `public/og-${lang}.jpg`, type: "jpeg", quality: 86 });
}
await browser.close();
