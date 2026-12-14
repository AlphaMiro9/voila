// A helper thread of the recognition worker: the same module on the shared memory with its own stack and thread-local
// storage. It runs its share of every parallel step (see parallelFor in worker.ts).
// Derived from tinyasr's web/index.html (GPL-3.0), https://github.com/dkaraush/tinyasr
onmessage = async ({ data: w }) => {
  const env = {
    memory: w.memory,
    now: () => performance.now() / 1000,
    parallel_for: () => {
      throw new Error("nested parallel step");
    },
  };
  const x = (await WebAssembly.instantiate(w.module as WebAssembly.Module, { env })).exports as any;
  x.__stack_pointer.value = w.top;
  x.__wasm_init_tls(w.tls);
  const ctl: Int32Array<SharedArrayBuffer> = w.ctl;
  let seen = 0;
  postMessage("up");
  for (;;) {
    for (let k = 0; Atomics.load(ctl, 0) === seen; k++) if (k > w.spin) Atomics.wait(ctl, 0, seen);
    seen = Atomics.load(ctl, 0);
    const n = ctl[1];
    const task = ctl[4];
    const ctx = ctl[5];
    for (let i; (i = Atomics.add(ctl, 2, 1)) < n; ) x.tinyasr_web_task(task, ctx, i);
    Atomics.add(ctl, 3, 1);
    Atomics.notify(ctl, 3);
  }
};
