// The whole demo with a pretended microphone, against the built site (npm run build && npm run preview):
// consent, download, live writing, then without a network, and nothing but GitHub's files on the wire.
// node tests/demo.mjs <folder with index.json> <language> [url] [pictures]
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
const [dir, lang = "de", url = "http://localhost:4321/voila", out = ""] = process.argv.slice(2);
const files = JSON.parse(readFileSync(`${dir}/index.json`, "utf8")).filter((f) => f.lang === lang).map((f) => f.file);

const maker = await chromium.launch();
const tool = await maker.newPage();
await tool.goto(url + "/icon.svg");
// one recording at a time: all of them in one answer are too much for the page
const pcm = [];
for (const f of files) {
  const part = await tool.evaluate(async (u) => {
    const b = await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(await (await fetch(u)).arrayBuffer());
    return Array.from(b.getChannelData(0), (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767));
  }, `data:audio/any;base64,${readFileSync(`${dir}/${f}`).toString("base64")}`);
  for (const v of part) pcm.push(v);
  for (let i = 0; i < 48000; i++) pcm.push(0);
}
await maker.close();
const head = Buffer.alloc(44);
head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length * 2, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(48000, 24); head.writeUInt32LE(96000, 28);
head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length * 2, 40);
const wav = `${mkdtempSync(tmpdir() + "/voila-")}/mic.wav`;
writeFileSync(wav, Buffer.concat([head, Buffer.from(Int16Array.from(pcm).buffer)]));

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`, "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ locale: lang, viewport: { width: 1440, height: 900 }, permissions: ["microphone"] });
const page = await ctx.newPage();
const wire = [];
ctx.on("request", (r) => wire.push({ m: r.method(), u: r.url(), body: r.postData()?.length ?? 0 }));
page.on("pageerror", (e) => console.log("page error:", e.message));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("console:", m.text().slice(0, 200)));
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) process.exitCode = 1; };
const state = (s, ms = 60000) => page.waitForSelector(`.stage[data-state=${s}]`, { timeout: ms });
const text = () => page.textContent("[data-text]");
const status = () => page.textContent("[data-status]");
const shot = (n) => out && page.screenshot({ path: `${out}/live-${lang}-${n}.png` });

let broken = 0;
await ctx.route(/raw\.githubusercontent\.com.*tzf/, (r) => (broken++ ? r.continue() : r.abort("connectionreset")));
await page.goto(`${url}/${lang === "en" ? "" : lang + "/"}`);
await page.waitForTimeout(2500);
const before = wire.filter((w) => !w.u.startsWith(url));
check(!before.some((w) => w.u.includes("raw.githubusercontent")), "no model is loaded before the visitor asks");
let t = Date.now();
await page.click(".try");
await page.waitForTimeout(1200);
await page.click("[data-orb]");
await state("listening");
console.log(`     listening ${((Date.now() - t) / 1000).toFixed(1)} s after the tap; isolated: ${await page.evaluate(() => crossOriginIsolated)}`);
check(broken > 1, "a broken connection during the download is picked up again");
await page.waitForTimeout(9000);
const online = await text();
console.log("     online: ", online, "|", await status());
check(online.length > 20, "writes while speaking");
await shot("online");
await ctx.setOffline(true);
const mark = wire.length;
await page.waitForTimeout(9000);
const offline = await text();
console.log("     offline:", offline.slice(-120), "|", await status());
check(offline.length > online.length, "keeps writing without a network");
await shot("offline");
await page.click("[data-orb]");
await page.waitForTimeout(3000);
console.log("     stopped:", await status());
check((await page.getAttribute(".stage", "data-state")) === "result", "shows the result and the downloads");
await shot("result");
check(wire.slice(mark).length === 0, "no request at all while offline");
await page.reload();
check((await page.textContent("h1")).length > 5, "the page opens again without a network");
await page.click("[data-orb]");
await state("listening", 30000);
check(true, "and listens again from its own storage");
await ctx.setOffline(false);
const hosts = new Set(wire.map((w) => new URL(w.u).protocol === "blob:" ? "blob" : new URL(w.u).host));
console.log("     addresses used:", [...hosts].join(", "));
check(wire.every((w) => w.m === "GET" && !w.body), "nothing was ever sent, only fetched");
await browser.close();
