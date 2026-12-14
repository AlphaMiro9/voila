import models from "../data/models.json";

/** A language the recognition knows, e.g. "de". */
export type Lang = keyof typeof models.languages;

export interface Word {
  text: string;
  start?: number;
  end?: number;
  /** Joined to the word before, without a space. */
  join?: boolean;
}

export type EngineEvent =
  | { type: "commit"; words: Word[] }
  | { type: "replace"; words: Word[] }
  | { type: "partial"; open: Word[]; tail: Word[] }
  | { type: "language"; lang: string }
  | { type: "end" | "speech" | "silence" };

export type ToWorker =
  | { type: "init"; wasm: ArrayBuffer; model: ArrayBuffer; vad: ArrayBuffer; threads: number }
  | { type: "start"; lang: string; saveCpu: boolean }
  | { type: "audio"; samples: Float32Array }
  | { type: "stop" };

export type FromWorker =
  | { type: "ready"; threads: number; loadMs: number }
  | { type: "events"; events: EngineEvent[]; heard: number; busyMs: number }
  | { type: "stopped" }
  | { type: "error"; text: string };
