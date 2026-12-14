import { fetchAll } from "./assets";
import type { FromWorker, Lang, ToWorker, Word } from "./types";
import EngineWorker from "./worker?worker";

export interface Transcript {
  /** Final words. */
  done: Word[];
  /** Heard, but may still change. */
  open: Word[];
}

export interface Stats {
  /** Seconds of sound recognized. */
  heard: number;
  /** Seconds of sound waiting to be recognized: grows when the device is too slow. */
  behind: number;
  /** Computing time per second of sound: below 1 keeps up. */
  load: number;
  /** The longest single step in milliseconds. */
  worst: number;
}

export const joinWords = (words: Word[]) =>
  words.reduce((s, w, i) => s + (i && !w.join && !/^\n/.test(w.text) && !s.endsWith("\n") ? " " : "") + w.text, "");

/** The library adds a full stop of its own after sentence marks it does not know, such as "。". */
function tidy(words: Word[], before?: Word): Word[] {
  const END = "[。！？।۔።។။]";
  return words
    .map((w) => ({ ...w, text: w.text.replace(new RegExp(`(${END})\\.+$`), "$1") }))
    .filter((w, i, all) => !(/^\.+$/.test(w.text) && new RegExp(`${END}$`).test((all[i - 1] ?? before)?.text ?? "")));
}

export function supported(): boolean {
  return (
    typeof WebAssembly === "object" &&
    typeof AudioWorkletNode === "function" &&
    typeof DecompressionStream === "function" &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!self.crypto?.subtle
  );
}

/** One language, ready to listen. Everything runs in this browser; nothing here sends sound anywhere. */
export class Recognizer {
  onTranscript: (t: Transcript, s: Stats) => void = () => {};
  onError: (text: string) => void = () => {};
  loadMs = 0;
  threads = 1;

  private worker = new EngineWorker();
  private sent = 0;
  private heard = 0;
  private busyMs = 0;
  private worst = 0;
  private done: Word[] = [];
  private open: Word[] = [];
  private stopped: (() => void) | null = null;

  private constructor(readonly lang: Lang) {}

  static async create(lang: Lang, onProgress: (done: number) => void, signal: AbortSignal, wantThreads = 4) {
    const threads = self.crossOriginIsolated ? Math.max(1, Math.min(wantThreads, navigator.hardwareConcurrency || 1)) : 1;
    const files = await fetchAll(lang, threads, signal, onProgress);
    const r = new Recognizer(lang);
    try {
      await new Promise<void>((ready, fail) => {
        r.worker.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
          if (m.type === "ready") {
            r.threads = m.threads;
            r.loadMs = m.loadMs;
            ready();
          } else if (m.type === "error") fail(new Error(m.text));
        };
        r.worker.onerror = (e) => fail(new Error(e.message));
        r.send({ type: "init", threads, ...files }, [files.wasm, files.model, files.vad]);
      });
    } catch (e) {
      r.close();
      throw e;
    }
    r.worker.onmessage = ({ data }) => r.receive(data);
    r.worker.onerror = (e) => r.onError(e.message);
    return r;
  }

  start(saveCpu = false) {
    this.sent = this.heard = this.busyMs = this.worst = 0;
    this.done = [];
    this.open = [];
    this.send({ type: "start", lang: this.lang, saveCpu });
  }

  push(samples: Float32Array) {
    this.sent += samples.length / 16000;
    this.send({ type: "audio", samples }, [samples.buffer]);
  }

  /** Resolves once everything heard so far is written down. */
  stop(): Promise<void> {
    return new Promise((done) => {
      this.stopped = done;
      this.send({ type: "stop" });
    });
  }

  close() {
    this.worker.terminate();
  }

  private send(m: ToWorker, transfer: Transferable[] = []) {
    this.worker.postMessage(m, transfer);
  }

  private receive(m: FromWorker) {
    if (m.type === "error") return this.onError(m.text);
    if (m.type === "stopped") {
      this.stopped?.();
      this.stopped = null;
      return;
    }
    if (m.type !== "events") return;
    this.heard += m.heard;
    this.busyMs += m.busyMs;
    this.worst = Math.max(this.worst, m.busyMs);
    for (const e of m.events) {
      if (e.type === "commit") this.done.push(...e.words), (this.open = []);
      else if (e.type === "replace") (this.done = [...e.words]), (this.open = []);
      else if (e.type === "partial") this.open = [...e.open, ...e.tail];
    }
    const done = tidy(this.done);
    this.onTranscript(
      { done, open: tidy(this.open, done.at(-1)) },
      {
        heard: this.heard,
        behind: this.sent - this.heard,
        load: this.heard ? this.busyMs / 1000 / this.heard : 0,
        worst: this.worst,
      },
    );
  }
}
