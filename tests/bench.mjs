// Measures the live recognition in Chromium with recordings: text, word errors, speed.
// node tests/bench.mjs <folder with index.json [{file, lang, ref}]> [url] [threads] [live] [save]
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const [dir, url = "http://localhost:4321/voila/lab", threads = "4", live = "", save = ""] = process.argv.slice(2);
const items = JSON.parse(readFileSync(`${dir}/index.json`, "utf8"));
const words = (s) => s.toLowerCase().normalize("NFC").replace(/ß/g, "ss").replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean);
function edits(a, b) {
  let row = b.map((_, j) => j + 1);
  row.unshift(0);
  a.forEach((w, i) => {
    const next = [i + 1];
    b.forEach((v, j) => next.push(Math.min(row[j] + (w !== v), row[j + 1] + 1, next[j] + 1)));
    row = next;
  });
  return row.at(-1);
}

const server = await chromium.launchServer();
// CPU=35: Chromium gets that share of one core, a rough stand-in for a slower device. Chromium moves itself into a
// systemd scope of its own, so the limit has to be set there.
if (process.env.CPU) {
  await new Promise((go) => setTimeout(go, 1000));
  const scope = readFileSync(`/proc/${server.process().pid}/cgroup`, "utf8").trim().split("/").at(-1);
  if (!/^app-org\.chromium.*\.scope$/.test(scope)) throw new Error(`no scope of its own: ${scope}`);
  execFileSync("systemctl", ["--user", "set-property", "--runtime", scope, `CPUQuota=${process.env.CPU}%`]);
}
const browser = await chromium.connect(server.wsEndpoint());
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.goto(url);
await page.waitForFunction(() => window.bench);
console.log("isolated:", await page.evaluate(() => crossOriginIsolated));
const sum = {};
for (const it of items) {
  const data = `data:audio/any;base64,${readFileSync(`${dir}/${it.file}`).toString("base64")}`;
  const r = await page.evaluate((a) => bench(...a), [it.lang, data, !!live, +threads, !!save]);
  const ref = words(it.ref);
  // languages written without spaces are compared letter by letter
  if (/^(zh|yue|ja|th|lo|km|my)$/.test(it.lang)) ref.splice(0, ref.length, ...ref.join(""));
  const said = /^(zh|yue|ja|th|lo|km|my)$/.test(it.lang) ? [...words(r.text).join("")] : words(r.text);
  const e = edits(ref, said);
  const s = (sum[it.lang + (it.file.includes("tel") ? " phone line" : "")] ??= { e: 0, n: 0, sec: 0, busy: 0, worst: 0, behind: 0, first: 0, k: 0, threads: r.threads });
  s.e += e; s.n += ref.length; s.sec += r.sec; s.busy += r.load * r.sec; s.k++;
  s.worst = Math.max(s.worst, r.worst); s.behind = Math.max(s.behind, r.behind); s.first += r.first;
  console.log(`${it.file} ${r.sec.toFixed(1)}s load ${(r.load * 100).toFixed(0)}% worst ${r.worst.toFixed(0)}ms ${e}/${ref.length}\n   ${r.text}`);
}
for (const [k, s] of Object.entries(sum))
  console.log(`${k}: ${s.k} recordings, ${s.sec.toFixed(0)} s, ${s.threads} thread(s), load ${((100 * s.busy) / s.sec).toFixed(1)} %, worst step ${s.worst.toFixed(0)} ms, word errors ${((100 * s.e) / s.n).toFixed(1)} %` + (live ? `, most behind ${s.behind.toFixed(2)} s, first words after ${(s.first / s.k / 1000).toFixed(2)} s` : ""));
await browser.close();
await server.close();
