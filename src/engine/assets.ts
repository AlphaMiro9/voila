// What the recognition needs, pinned byte by byte. The models come from GitHub (tinyasr, GPL-3.0) at a fixed commit and
// are checked against their git blob hash, as the app does; the WebAssembly files are served by this site.
import type { Lang } from "./types";

const COMMIT = "25cfa0b2a486b4f72b5fd59fdd8c86367a8870b6";
const MODELS = `https://raw.githubusercontent.com/dkaraush/tinyasr/${COMMIT}/models/`;
const CACHE = "voila-models-v1";

interface RemoteFile {
  name: string;
  bytes: number;
  sha1: string;
}

const VAD: RemoteFile = { name: "silero_vad.onnx.gz", bytes: 1_936_861, sha1: "a7c248644718ed29544de783889463a292995045" };
const MODEL: Record<Lang, RemoteFile> = {
  de: { name: "fr-de.tzf.gz", bytes: 32_274_593, sha1: "12ade73014b8d33d2b7b12fa23b8e8fd5e9180e0" },
  en: { name: "en-es-it-pt.tzf.gz", bytes: 32_201_841, sha1: "fa7fd4dd5521159511303a93b307cef17dfbd7b7" },
};

/** The whole download for one language, as shown to the visitor before it starts. */
export const downloadBytes = (lang: Lang) => MODEL[lang].bytes + VAD.bytes + 753_167;

async function gitBlobHash(data: Uint8Array): Promise<string> {
  const head = new TextEncoder().encode(`blob ${data.length}\0`);
  const all = new Uint8Array(head.length + data.length);
  all.set(head);
  all.set(data, head.length);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-1", all));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function gunzip(data: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

// Storage can be missing or full (private windows): the demo then simply downloads again next time.
const openCache = () => caches.open(CACHE).catch(() => null);

async function remote(file: RemoteFile, signal: AbortSignal, onBytes: (n: number) => void): Promise<ArrayBuffer> {
  const url = MODELS + file.name;
  const cache = await openCache();
  const hit = await cache?.match(url).catch(() => undefined);
  if (hit) {
    const data = new Uint8Array(await hit.arrayBuffer());
    if ((await gitBlobHash(data)) === file.sha1) {
      onBytes(file.bytes);
      return gunzip(data);
    }
    await cache?.delete(url);
  }

  const data = new Uint8Array(file.bytes);
  // a connection may break in the middle of 35 MB, above all on the move: start that file again, twice at most
  for (let attempt = 1; ; attempt++) {
    let got = 0;
    try {
      const res = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok || !res.body) throw new Error(`${file.name}: ${res.status}`);
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (got + value.length > file.bytes) throw new Error(`${file.name}: larger than expected`);
        data.set(value, got);
        got += value.length;
        onBytes(value.length);
      }
      if (got !== file.bytes) throw new Error(`${file.name}: cut short`);
      break;
    } catch (e) {
      if (signal.aborted || attempt === 3) throw e;
      onBytes(-got);
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  if ((await gitBlobHash(data)) !== file.sha1) throw new Error(`${file.name}: checksum mismatch`);
  await cache?.put(url, new Response(data)).catch(() => {});
  return gunzip(data);
}

export async function isStored(lang: Lang): Promise<boolean> {
  if (!("caches" in self)) return false;
  const cache = await openCache();
  return !!(await cache?.match(MODELS + MODEL[lang].name).catch(() => undefined));
}

async function wasm(threads: number, signal: AbortSignal): Promise<ArrayBuffer> {
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/engine/tinyasr${threads > 1 ? "-mt" : ""}`;
  // the relaxed-SIMD build gives the same results faster, where the browser has it
  for (const name of [`${base}-relaxed.wasm`, `${base}.wasm`]) {
    const res = await fetch(name, { signal });
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    const data = await res.arrayBuffer();
    if (WebAssembly.validate(data)) return data;
  }
  throw new Error("unsupported");
}

export async function fetchAll(lang: Lang, threads: number, signal: AbortSignal, onProgress: (done: number) => void) {
  const total = downloadBytes(lang);
  let got = 0;
  const add = (n: number) => onProgress(Math.min(1, (got += n) / total));
  const [engine, vad, model] = await Promise.all([
    wasm(threads, signal).then((b) => (add(b.byteLength), b)),
    remote(VAD, signal, add),
    remote(MODEL[lang], signal, add),
  ]);
  return { wasm: engine, vad, model };
}
