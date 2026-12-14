// The stage: microphone on, the visitor's words in large type, then the proof without internet.
import type { Aurora } from "./aurora";
import type { Orb } from "./orb";
import { Loudness, Page } from "./transcript";
import type { Recognizer, Stats } from "../engine/recognizer";
import type { Mic } from "../engine/mic";
import type { Lang, Word } from "../engine/types";

type State = "idle" | "loading" | "listening" | "demo" | "result";
type Texts = Record<string, string>;
type Script = [string, number][];

const RESUME = "voila-demo"; // survives the one reload that switches on several cores
const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms));

export function initStage(root: HTMLElement, orb: Orb, aurora: Aurora) {
  const t: Texts = JSON.parse($("#stage-texts").textContent!);
  const script: Script = JSON.parse($("#stage-script").textContent!);
  const button = $<HTMLButtonElement>("[data-orb]", root);
  const label = $("[data-label]", root);
  const note = $("[data-note]", root);
  const status = $("[data-status]", root);
  const page = new Page($("[data-page]", root), $("[data-text]", root));
  const loudness = new Loudness();
  const number = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 0 });

  let state: State = "idle";
  let run = 0; // raised whenever something new starts, so that late answers of the old are ignored
  let abort: AbortController | null = null;
  let mic: Mic | null = null;
  let current: Recognizer | null = null;
  let offlineWords = 0;

  const lang = () => $<HTMLInputElement>("input[name=speak]:checked", root).value as Lang;
  const level = (v: number) => (orb.level = aurora.level = v);

  function go(next: State, message = "") {
    state = next;
    root.dataset.state = next;
    for (const el of root.querySelectorAll<HTMLElement>("[data-on]")) el.hidden = !el.dataset.on!.split(" ").includes(next);
    orb.set(next === "demo" ? "listening" : next === "result" ? "done" : next);
    if (next !== "listening" && next !== "demo") level(0);
    label.textContent = { idle: t.start, loading: t.cancel, listening: t.stop, demo: t.demoEnd, result: t.again }[next];
    button.setAttribute("aria-label", label.textContent!);
    say(message);
  }
  /** The line under the words: what happens now, or what went wrong. */
  function say(text: string) {
    if (status.textContent !== text) status.textContent = text;
  }

  const sizeOf = async () => (await import("../engine/assets")).downloadBytes(lang()) / 1e6;
  async function showConsent() {
    const { isStored } = await import("../engine/assets");
    note.textContent = (await isStored(lang())) ? t.stored : t.consent.replace("{size}", number.format(await sizeOf()));
  }

  /** GitHub Pages cannot switch on several cores by itself; the service worker can, after one reload. */
  async function cores(): Promise<boolean> {
    if (self.crossOriginIsolated || !("serviceWorker" in navigator) || sessionStorage.getItem(RESUME)) return true;
    try {
      sessionStorage.setItem(RESUME, lang());
      await navigator.serviceWorker.register(root.dataset.sw!);
      await navigator.serviceWorker.ready;
      for (let k = 0; !navigator.serviceWorker.controller && k < 40; k++) await wait(50);
      if (!navigator.serviceWorker.controller) return true;
    } catch {
      return true; // one core it is
    }
    history.replaceState(null, "", "#" + root.id);
    location.reload();
    return false;
  }

  async function load(): Promise<Recognizer | null> {
    const id = ++run;
    const language = lang();
    if (current?.lang === language) return current;
    go("loading", t.preparing);
    orb.progress = 0;
    abort = new AbortController();
    if (!(await cores())) return null;
    const { Recognizer } = await import("../engine/recognizer");
    const total = await sizeOf();
    const made = await Recognizer.create(
      language,
      (p) => {
        if (id !== run) return;
        orb.progress = p;
        say(p < 1 ? t.loading.replace("{done}", number.format(p * total)).replace("{size}", number.format(total)) : t.preparing);
      },
      abort.signal,
    );
    if (id !== run) {
      made.close();
      return null;
    }
    current?.close();
    return (current = made);
  }

  function guide(stats: Stats) {
    if (!navigator.onLine) return say(t.offline);
    if (stats.behind > 4) return say(t.slow);
    if (page.empty) return say(t.listening);
    say(stats.heard < 7 ? t.loud : t.dare);
  }

  async function speak() {
    const { supported } = await import("../engine/recognizer");
    if (!supported()) return go("idle", t.unsupported);
    let r: Recognizer | null;
    try {
      r = await load();
    } catch (e) {
      if (state !== "loading") return; // cancelled
      console.warn(e);
      return go("idle", (e as Error).message === "unsupported" ? t.unsupported : t.failed);
    }
    if (!r) return;
    const id = run;
    const recognizer = r;
    loudness.reset();
    page.clear();
    offlineWords = 0;
    recognizer.onTranscript = (text, stats) => {
      if (id !== run) return;
      page.show(text, (w) => loudness.of(w));
      if (!navigator.onLine) offlineWords = Math.max(offlineWords, text.done.length + text.open.length);
      if (state === "listening") guide(stats);
    };
    recognizer.onError = () => {
      mic?.stop();
      mic = null;
      current?.close();
      current = null;
      go("idle", t.broken);
    };
    recognizer.start(recognizer.threads === 1 || matchMedia("(pointer: coarse)").matches);
    try {
      const opened = await openAnyMic((s) => {
        level(loudness.add(s));
        recognizer.push(s);
      });
      if (id !== run) return opened.stop();
      mic = opened;
    } catch (e) {
      const name = (e as DOMException).name;
      return go("idle", name === "NotFoundError" ? t.noMic : t.denied);
    }
    go("listening", navigator.onLine ? t.listening : t.offline);
  }

  /** Some setups deliver only silence without the browser's own processing: then ask again with it. */
  async function openAnyMic(onSamples: (s: Float32Array) => void): Promise<Mic> {
    const { openMic } = await import("../engine/mic");
    let heard = 0;
    let peak = 0;
    let closed = false;
    let active = await openMic((s) => {
      for (const v of s) peak = Math.max(peak, Math.abs(v));
      heard += s.length;
      if (heard >= 32000 && peak < 0.0005 && heard < 32000 + s.length)
        openMic(onSamples, false)
          .then((again) => {
            active.stop();
            active = again;
            if (closed) again.stop();
          })
          .catch(() => {});
      onSamples(s);
    });
    return {
      stop() {
        closed = true;
        active.stop();
      },
    };
  }

  async function stop() {
    mic?.stop();
    mic = null;
    level(0);
    const id = run;
    go("result", t.preparing);
    await current?.stop();
    if (id !== run) return;
    if (page.empty) return go("idle", t.nothing);
    say(offlineWords ? t.resultOffline : t.result);
  }

  async function demo() {
    const id = ++run;
    page.clear();
    go("demo", t.demo);
    const words: Word[] = [];
    const loud: number[] = [];
    await wait(500);
    for (const [word, strength] of script) {
      if (id !== run) return;
      if (word === "|") {
        level(0);
        await wait(650);
        continue;
      }
      const beats = 2 + Math.round(word.length / 2.2);
      for (let k = 0; k < beats; k++) {
        if (id !== run) return;
        level((0.25 + 0.75 * strength) * (0.55 + 0.45 * Math.random()));
        if (k === 1) {
          words.push({ text: word });
          loud.push(strength);
          page.show({ done: words.slice(0, -1), open: words.slice(-1) }, (_, i) => loud[i]);
        }
        await wait(62);
      }
    }
    level(0);
    await wait(900);
    if (id === run) {
      page.show({ done: words, open: [] }, (_, i) => loud[i]);
      go("result", t.result);
    }
  }

  function cancel() {
    run++;
    abort?.abort();
    go("idle");
  }

  button.addEventListener("click", () => {
    if (state === "idle" || state === "result") speak();
    else if (state === "listening") stop();
    else cancel();
  });
  for (const [on, off] of [["pointerdown", "pointerup"], ["pointerdown", "pointerleave"]]) {
    button.addEventListener(on, () => (orb.pressed = true));
    button.addEventListener(off, () => (orb.pressed = false));
  }
  $("[data-watch]", root).addEventListener("click", demo);
  for (const el of root.querySelectorAll("input[name=speak]")) el.addEventListener("change", showConsent);

  const network = () => {
    const off = !navigator.onLine;
    document.documentElement.classList.toggle("offline", off);
    aurora.offline = off;
    aurora.wake();
    if (state === "listening" && off) say(t.offline);
  };
  addEventListener("online", network);
  addEventListener("offline", network);
  network();

  // never listen unseen
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "listening") stop();
  });
  addEventListener("pagehide", () => mic?.stop());

  let resume: string | null = null;
  try {
    resume = sessionStorage.getItem(RESUME);
  } catch {}
  if (resume && location.hash === "#" + root.id) {
    const radio = root.querySelector<HTMLInputElement>(`input[name=speak][value="${resume}"]`);
    if (radio) radio.checked = true;
    history.replaceState(null, "", location.pathname + location.search);
    root.scrollIntoView({ behavior: "instant" });
    speak();
  }
  // the size and "already downloaded" only matter once the stage comes near
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    showConsent();
  }, { rootMargin: "50%" }).observe(root);

  return { speak };
}
