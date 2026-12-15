// Sets what was said in large type, every word in the weight of the voice: loud words bold, quiet ones thin.
import type { Transcript } from "../engine/recognizer";
import type { Word } from "../engine/types";

const STEP = 0.04; // the microphone delivers 40 ms pieces

/** Loudness over time, in decibels, and the 0..1 level that drives the microphone and the lights. */
export class Loudness {
  private db: number[] = [];
  private floor = -60;

  reset() {
    this.db = [];
    this.floor = -60;
  }

  /** Takes one piece of sound and returns its level. */
  add(samples: Float32Array): number {
    let e = 0;
    for (const v of samples) e += v * v;
    const db = 10 * Math.log10(e / samples.length + 1e-9);
    this.db.push(db);
    // the room's own noise: follows quiet at once, rises only slowly
    this.floor = db < this.floor ? db : this.floor + Math.min(0.06, db - this.floor);
    return Math.max(0, Math.min(1, (db - Math.max(this.floor, -62) - 9) / 30));
  }

  /** 0 for the quietest, 1 for the loudest speech, 0.5 for this speaker's usual voice. */
  of(word: Word): number {
    if (word.start === undefined || word.end === undefined) return 0.5;
    const speech = this.db.filter((d) => d > this.floor + 10).sort((a, b) => a - b);
    if (speech.length < 12) return 0.5;
    const usual = speech[Math.floor(speech.length * 0.6)];
    const part = this.db.slice(Math.floor(word.start / STEP), Math.ceil(word.end / STEP) + 1).sort((a, b) => b - a);
    if (!part.length) return 0.5;
    const top = part.slice(0, Math.max(1, Math.ceil(part.length / 2)));
    const loud = top.reduce((s, d) => s + d, 0) / top.length;
    return Math.max(0, Math.min(1, 0.5 + (loud - usual) / 14));
  }
}

// a font without the in-between weights picks the nearest it has
const weight = (loud: number) => Math.round(220 + 760 * loud ** 0.9);

export class Page {
  private spans: HTMLSpanElement[] = [];
  private set: number[] = [];

  constructor(private box: HTMLElement, private text: HTMLElement) {
    new ResizeObserver(() => this.fit()).observe(box);
  }

  clear() {
    this.text.replaceChildren();
    this.spans = [];
    this.set = [];
  }

  get empty() {
    return !this.spans.length;
  }

  /** `loud` is asked once per word while it may change, and keeps its answer when the word is final. */
  show(t: Transcript, loud: (w: Word, i: number) => number) {
    const words = [...t.done, ...t.open];
    words.forEach((w, i) => {
      let el = this.spans[i];
      if (!el) {
        el = this.spans[i] = document.createElement("span");
        el.className = "word";
        if (i && !w.join) this.text.append(" ");
        this.text.append(el);
      }
      if (el.textContent !== w.text) el.textContent = w.text;
      const final = i < t.done.length;
      if (!(final && this.set[i])) {
        el.style.fontWeight = String(weight(loud(w, i)));
        this.set[i] = final ? 1 : 0;
      }
      el.classList.toggle("open", !final);
    });
    for (const gone of this.spans.splice(words.length)) {
      if (gone.previousSibling?.nodeType === Node.TEXT_NODE) gone.previousSibling.remove();
      gone.remove();
    }
    this.set.length = words.length;
    this.fit();
  }

  /** As large as the space allows; once at the smallest size, older lines leave at the top. */
  private fit() {
    const { clientHeight: h, clientWidth: w } = this.box;
    if (!h || !this.spans.length) return;
    const max = Math.min(w * 0.135, h * 0.34, 148);
    const min = Math.max(26, Math.min(40, w * 0.07));
    let size = max;
    for (; size > min; size *= 0.9) {
      this.text.style.fontSize = `${size}px`;
      if (this.text.scrollHeight <= h && this.text.scrollWidth <= w) break;
    }
    if (size <= min) this.text.style.fontSize = `${min}px`;
    this.box.scrollTop = this.box.scrollHeight;
  }
}
