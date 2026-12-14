// Registered only when a visitor starts the microphone demo. Two jobs:
// 1. GitHub Pages cannot send the headers that let the recognition use several cores; they are added here.
// 2. The page, once used, also opens without a network. Nothing else is stored, nothing is sent.
const CACHE = "voila-site-v1";
const KEEP = [CACHE, "voila-models-v1"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (ev) =>
  ev.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("voila-") && !KEEP.includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);

function isolate(res) {
  if (!res || res.type === "opaque" || res.type === "opaqueredirect" || res.redirected) return res;
  const headers = new Headers(res.headers);
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function answer(request) {
  const cache = await caches.open(CACHE);
  const fixed = /\/_astro\//.test(new URL(request.url).pathname); // the file name changes with the content
  if (fixed) {
    const hit = await cache.match(request);
    if (hit) return isolate(hit);
  }
  try {
    const res = await fetch(request);
    if (res.ok && res.type === "basic") await cache.put(request, res.clone()).catch(() => {});
    return isolate(res);
  } catch (e) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return isolate(hit);
    throw e;
  }
}

self.addEventListener("fetch", (ev) => {
  const r = ev.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
  ev.respondWith(answer(r));
});
