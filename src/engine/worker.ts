// Recognition worker: tinyasr (WebAssembly), one model, one session per recording. The session logic (streaming pass,
// re-decoding, voice activity, sentence ends) lives in the library; this only moves bytes and JSON.
// Derived from tinyasr's web/index.html (GPL-3.0), https://github.com/dkaraush/tinyasr
import HelperWorker from "./helper?worker";
import type { EngineEvent, FromWorker, ToWorker } from "./types";

const GREEDY = 1; // beam width of the full-context pass; a wider beam is slower in WebAssembly
const SPIN = 2000; // checks before sleeping: the next step usually comes within microseconds
const post = (m: FromWorker) => postMessage(m);

let x: any = null; // the module's exports
let memory: WebAssembly.Memory;
let model = 0;
let session = 0;

// Threads: the memory is shared with helper workers which run the library's parallel steps.
let helpers = 0;
// 0 step, 1 task count, 2 next task, 3 helpers done, 4 task, 5 context
const ctl = new Int32Array(typeof SharedArrayBuffer === "function" ? new SharedArrayBuffer(64) : new ArrayBuffer(64));

function parallelFor(n: number, task: number, ctx: number) {
  ctl[1] = n;
  ctl[4] = task;
  ctl[5] = ctx;
  Atomics.store(ctl, 2, 0);
  Atomics.store(ctl, 3, 0);
  Atomics.add(ctl, 0, 1);
  Atomics.notify(ctl, 0);
  for (let i; (i = Atomics.add(ctl, 2, 1)) < n; ) x.tinyasr_web_task(task, ctx, i);
  // every helper reports once per step, so ctx is not used any more once this returns
  for (let k = 0, done; (done = Atomics.load(ctl, 3)) < helpers; k++) if (k > SPIN) Atomics.wait(ctl, 3, done, 1);
}

const bytes = () => new Uint8Array(memory.buffer);

function put(b: Uint8Array): [number, number] {
  const p = x.tinyasr_alloc(b.length);
  bytes().set(b, p);
  return [p, b.length];
}
const putString = (s: string) => put(new TextEncoder().encode(s + "\0"));
const free = ([p, n]: [number, number]) => x.tinyasr_dealloc(p, n);

function readString(p: number): string {
  const m = bytes();
  let end = p;
  while (m[end]) end++;
  return new TextDecoder().decode(m.slice(p, end));
}

async function init(m: Extract<ToWorker, { type: "init" }>) {
  const now = () => performance.now() / 1000;
  if (m.threads > 1) {
    memory = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true }); // the limits the module is built with
    const module = await WebAssembly.compile(m.wasm);
    x = (await WebAssembly.instantiate(module, { env: { memory, now, parallel_for: parallelFor } })).exports;
    const STACK = 1 << 20;
    const want = m.threads - 1;
    await Promise.all(
      Array.from({ length: want }, () => {
        const w = new HelperWorker();
        const stack = x.tinyasr_alloc(STACK);
        const tls = x.tinyasr_alloc(x.__tls_size.value);
        return new Promise<void>((up, fail) => {
          w.onmessage = () => up();
          w.onerror = fail;
          w.postMessage({ module, memory, ctl, top: stack + STACK, tls, spin: SPIN });
        });
      }),
    );
    helpers = want;
  } else {
    const { instance } = await WebAssembly.instantiate(m.wasm, { env: { now } });
    x = instance.exports;
    memory = x.memory;
  }

  const t = performance.now();
  const a = put(new Uint8Array(m.model));
  const v = put(new Uint8Array(m.vad));
  const err = x.tinyasr_alloc(256);
  model = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a);
  free(v);
  const text = model ? "" : readString(err);
  x.tinyasr_dealloc(err, 256);
  if (!model) throw new Error(text || "the model could not be loaded");
  if (helpers) x.tinyasr_set_parallel_for(model, x.tinyasr_web_parallel_for(), 0, helpers + 1);
  post({ type: "ready", threads: helpers + 1, loadMs: performance.now() - t });
}

// saveCpu: the library re-reads the open sentence less often, for slow devices
function start(lang: string, saveCpu: boolean) {
  if (session) x.tinyasr_session_free(session);
  const l = putString(lang);
  session = x.tinyasr_session_new(model, l[0], 0, x.tinyasr_clock(), GREEDY, saveCpu ? 1 : 0);
  free(l);
}

function push(samples: Float32Array): EngineEvent[] {
  const p = x.tinyasr_alloc(samples.length * 4);
  new Float32Array(memory.buffer, p, samples.length).set(samples);
  try {
    return JSON.parse(readString(x.tinyasr_session_push(session, p, samples.length)));
  } finally {
    x.tinyasr_dealloc(p, samples.length * 4);
  }
}

onmessage = async ({ data: m }: MessageEvent<ToWorker>) => {
  try {
    if (m.type === "init") await init(m);
    else if (m.type === "start") start(m.lang, m.saveCpu);
    else if (m.type === "audio") {
      if (!session) return;
      const t = performance.now();
      const events = push(m.samples);
      post({ type: "events", events, heard: m.samples.length / 16000, busyMs: performance.now() - t });
    } else if (m.type === "stop") {
      if (session) {
        const t = performance.now();
        const events = JSON.parse(readString(x.tinyasr_session_finish(session)));
        x.tinyasr_session_free(session);
        session = 0;
        post({ type: "events", events, heard: 0, busyMs: performance.now() - t });
      }
      post({ type: "stopped" });
    }
  } catch (e) {
    post({ type: "error", text: e instanceof Error ? e.message : String(e) });
  }
};
