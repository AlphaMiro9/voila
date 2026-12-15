// Checks the built site (npm run build, npm run preview -- --port 4322): node tests/site.mjs [url]
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const langs = Object.keys(JSON.parse(readFileSync("src/i18n/app.json", "utf8")));
const url = process.argv[2] ?? "http://localhost:4322/voila";
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) process.exitCode = 1; };
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
const API = "**/api.github.com/**";
const open = async (path, options = {}, api = null) => {
  const ctx = await browser.newContext({ locale: "en", viewport: { width: 1440, height: 900 }, ...options });
  const page = await ctx.newPage();
  page.problems = [];
  page.wire = [];
  page.on("pageerror", (e) => page.problems.push(e.message));
  page.on("request", (r) => page.wire.push(r.url()));
  if (api) await page.route(API, api);
  await page.goto(url + path);
  return page;
};

for (const [lang, path] of [["en", "/"], ["de", "/de/"], ["ar", "/ar/"], ["ta", "/ta/"], ["ja", "/ja/"], ["en", "/privacy/"], ["de", "/de/datenschutz/"], ["fr", "/fr/privacy/"]])
  for (const width of [360, 768, 1440, 1920]) {
    const page = await open(path, { viewport: { width, height: 800 }, locale: lang });
    await page.waitForTimeout(250);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const l = await page.getAttribute("html", "lang");
    check(over <= 0 && !page.problems.length && l === lang, `${path} at ${width}: fits, no script errors ${page.problems.join()}`);
    await page.context().close();
  }

{
  const page = await open("/", { locale: "de-AT" });
  await page.waitForURL("**/de/");
  await page.selectOption("[data-site]", "en");
  await page.waitForURL("**/voila/");
  await page.reload();
  check(page.url().endsWith("/voila/"), "German browsers start in German, and the visitor's own choice stays");
  await page.context().close();
}
{
  const page = await open("/", { javaScriptEnabled: false });
  const seen = await page.isVisible(".hero .apk") && await page.isVisible(".zapstore >> nth=0") && await page.isVisible("text=The free voice keyboard");
  check(seen && ((await page.locator(".phone img").count()) >= 3), "without scripts: headline, downloads and pictures are there");
  await page.context().close();
}
{
  const page = await open("/", {}, (r) => r.abort());
  const before = await page.getAttribute("[data-apk]", "href");
  await page.waitForTimeout(2500);
  check((await page.getAttribute("[data-apk]", "href")) === before && /v\d/.test(await page.textContent(".apk small")), "GitHub down: the built-in link stays");
  await page.context().close();
}
{
  const sum = "ab".repeat(32);
  const body = { tag_name: "v9.8.7", assets: [{ name: "VoilaSpeech-9.8.7.apk", state: "uploaded", size: 12_340_000, digest: `sha256:${sum}` }] };
  const page = await open("/", {}, (r) => r.fulfill({ json: body, headers: { "access-control-allow-origin": "*" } }));
  await page.waitForTimeout(2500);
  const hrefs = await page.locator("[data-apk]").evaluateAll((a) => a.map((x) => x.href + x.querySelector("small").textContent));
  check(hrefs.every((h) => h === "https://github.com/AlphaMiro9/Voila-Speech/releases/download/v9.8.7/VoilaSpeech-9.8.7.apkv9.8.7, 12.3 MB") && (await page.textContent("[data-sha]")) === sum, "a newer release: link, version, size and checksum follow");
  await page.context().close();
}
{
  const page = await open("/de/", { locale: "de", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const hosts = () => [...new Set(page.wire.map((u) => new URL(u).host))].filter((h) => h !== new URL(url).host);
  await page.waitForTimeout(2500);
  check(hosts().every((h) => h === "api.github.com"), `only GitHub is contacted: ${hosts()}`);
  check((await page.context().cookies()).length === 0, "no cookies");
  const bar = () => page.evaluate(() => document.querySelector("[data-bar]").classList.contains("on"));
  const to = async (s) => { await page.evaluate((q) => document.querySelector(q).scrollIntoView({ behavior: "instant" }), s); await page.waitForTimeout(500); };
  const states = [await bar()];
  for (const s of [".stories h2", ".world", ".setup .get"]) await to(s), states.push(await bar());
  check(states.join() === "false,true,true,false", `the bar on phones shows only where the buttons are away: ${states}`);
  await to(".world");
  const wall = await page.locator(".wall ul:not([aria-hidden]) a").evaluateAll((a) => a.map((x) => x.dataset.lang));
  check(wall.length === 65 && new Set(wall).size === 65, "65 languages on the wall");
  check((await page.locator("[data-speak] option").count()) === 74, "74 languages to speak");
  await page.locator(".wall a[data-lang=ar]").first().evaluate((a) => a.click());
  await page.waitForURL("**/ar/");
  check((await page.getAttribute("html", "dir")) === "rtl", "a language on the wall opens the page in it, right to left where it belongs");
  await page.context().close();
}
{
  const page = await open("/", {});
  await page.evaluate(() => document.querySelector("[data-watch]").click());
  await page.waitForSelector(".stage[data-state=result]", { timeout: 30000 });
  check((await page.textContent("[data-text]")).length > 40 && (await page.isVisible(".stage .apk")), "the demonstration runs and ends with the downloads");
  for (const l of langs) {
    const r = await page.goto(`${url}/${l === "en" ? "" : l + "/"}`);
    const own = await page.evaluate(() => ({ alt: document.querySelectorAll("link[hreflang]").length, text: document.querySelector("main").innerText, picture: document.querySelector("meta[property='og:image']").content }));
    const picture = await page.request.get(url + own.picture.split("/voila")[1]);
    if (!r.ok() || own.alt !== 66 || /undefined|%\d|\*/.test(own.text) || !picture.ok()) check(false, `page ${l}`);
  }
  check(true, `${langs.length} languages opened`);
  const links = new Set();
  for (const p of ["/", "/de/", "/fr/", "/privacy/"]) {
    await page.goto(url + p);
    for (const h of await page.locator("a[href]").evaluateAll((a) => a.map((x) => x.href.split("#")[0]))) links.add(h);
  }
  const apk = [...links].find((l) => l.endsWith(".apk"));
  const sha = await (await page.goto(url + "/"), page.textContent("[data-sha]"));
  for (const l of links) {
    if (l === apk) continue;
    const status = await fetch(l, { headers: { "user-agent": "Mozilla/5.0" } }).then((r) => r.status, () => 0);
    // a shop may refuse machines (403, 429); only "not there" is a broken link. This site's own repository may be private.
    check(![0, 404, 410].includes(status), `link ${l} ${status}`);
  }
  const file = Buffer.from(await (await fetch(apk)).arrayBuffer());
  check(createHash("sha256").update(file).digest("hex") === sha, `the APK loads and matches the checksum on the page (${file.length} bytes)`);
}
await browser.close();
