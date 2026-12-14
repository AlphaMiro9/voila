// The living microphone of the app (VoiceOrb.kt), redrawn on a canvas: the body keeps springing to the next shape while
// it listens, breathes with the voice and sends out rings; its halo turns the other way.
import { SAMPLES, cookie9, cycle } from "./shapes";

export type Phase = "idle" | "loading" | "listening" | "done";
type Rgb = [number, number, number];

const MIC = "M12,14c1.66,0 2.99,-1.34 2.99,-3L15,5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6c0,1.66 1.34,3 3,3zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11H5c0,3.41 2.72,6.23 6,6.72V21h2v-3.28c3.28,-0.48 6,-3.3 6,-6.72h-1.7z";
// body colours at rest and while recording (the recording palette is stronger, as in the app)
const REST: Rgb[] = [[255, 214, 178], [255, 183, 128], [226, 150, 150]];
const LIVE: Rgb[] = [[255, 158, 84], [244, 208, 86], [232, 108, 128]];
const still = matchMedia("(prefers-reduced-motion: reduce)");

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Rgb;
const rgba = (c: Rgb, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;

class Spring {
  v = 0;
  constructor(public x: number, private damping: number, private stiffness: number) {}
  step(to: number, dt: number) {
    const w = Math.sqrt(this.stiffness);
    this.v += (this.stiffness * (to - this.x) - 2 * this.damping * w * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export class Orb {
  phase: Phase = "idle";
  /** 0 to 1, read on every frame. */
  level = 0;
  /** 0 to 1 while loading, otherwise ignored. */
  progress = 0;
  pressed = false;

  private ctx: CanvasRenderingContext2D;
  private mic = new Path2D(MIC);
  private from = 0;
  private morph = new Spring(0, 0.55, 50);
  private loud = new Spring(0, 0.45, 400);
  private rec = new Spring(0, 0.8, 200);
  private press = new Spring(1, 0.4, 1500);
  private time = 0;
  private last = 0;
  private frame = 0;
  private visible = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    new ResizeObserver(() => this.fit()).observe(canvas);
    new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.wake();
    }).observe(canvas);
    document.addEventListener("visibilitychange", () => this.wake());
    still.addEventListener("change", () => this.wake());
  }

  set(phase: Phase) {
    this.phase = phase;
    this.wake();
  }

  private fit() {
    const dpr = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * dpr);
    this.canvas.height = Math.round(this.canvas.clientHeight * dpr);
    this.draw();
  }

  private wake() {
    if (this.frame || !this.visible || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  private tick(now: number) {
    this.frame = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const active = this.phase === "listening" || this.phase === "loading";
    if (!still.matches) {
      this.time += dt;
      // springs are stiff: small steps keep them stable at any frame rate
      for (let k = 0, n = Math.max(1, Math.ceil(dt / 0.004)); k < n; k++) {
        const h = dt / n;
        this.morph.step(active ? 1 : 0, h);
        this.loud.step(this.phase === "listening" ? this.level : 0, h);
        this.rec.step(this.phase === "listening" ? 1 : 0, h);
        this.press.step(this.pressed ? 0.86 : 1, h);
        if (active && Math.abs(1 - this.morph.x) < 0.01 && Math.abs(this.morph.v) < 0.05) {
          this.from = (this.from + 1) % cycle.length;
          this.morph.x = this.morph.v = 0;
        }
      }
    } else {
      this.rec.x = this.phase === "listening" ? 1 : 0;
      this.loud.x = 0;
    }
    this.draw();
    if (this.visible && !document.hidden) this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  private shape(a: Float32Array, b: Float32Array, t: number, r: number, turn: number) {
    const g = this.ctx;
    g.beginPath();
    for (let s = 0; s < SAMPLES; s++) {
      const angle = turn + (2 * Math.PI * s) / SAMPLES;
      const q = r * (a[s] + (b[s] - a[s]) * t);
      g.lineTo(Math.cos(angle) * q, Math.sin(angle) * q);
    }
    g.closePath();
  }

  private draw() {
    const g = this.ctx;
    const size = Math.min(this.canvas.width, this.canvas.height);
    if (!size) return;
    const r = size / 2 / 1.9; // the app's proportion: room for halo, rings and glow
    const loud = Math.max(0, this.loud.x);
    const rec = Math.max(0, Math.min(1, this.rec.x));
    const spin = (this.time / 14) * 2 * Math.PI;
    const breathe = 0.5 - 0.5 * Math.cos((this.time / 2.2) * Math.PI);
    const c = REST.map((q, i) => mix(q, LIVE[i], rec));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.translate(this.canvas.width / 2, this.canvas.height / 2);

    const aura = r * Math.min(1.88, 1.5 + 0.4 * loud);
    const glow = g.createRadialGradient(0, 0, r * 0.4, 0, 0, aura);
    glow.addColorStop(0, rgba(c[0], 0.3 + rec * (0.15 + 0.35 * loud) + 0.08 * breathe));
    glow.addColorStop(1, rgba(c[0], 0));
    g.fillStyle = glow;
    g.fillRect(-size / 2, -size / 2, size, size);

    if (this.phase === "listening" && !still.matches)
      for (let k = 0; k < 3; k++) {
        const f = (this.time / 2.4 + k / 3) % 1;
        g.beginPath();
        g.arc(0, 0, Math.min(size / 2 - 2, r * (1.02 + f * (0.55 + 0.35 * loud))), 0, 2 * Math.PI);
        g.strokeStyle = rgba(c[0], (1 - f) * (0.14 + 0.45 * loud));
        g.lineWidth = Math.max(0.5, r * (0.035 + 0.07 * loud) * (1 - f));
        g.stroke();
      }

    const n = cycle.length;
    const scale = this.press.x * (1 + 0.03 * breathe);
    this.shape(cycle[(this.from + 2) % n], cycle[(this.from + 3) % n], this.morph.x, r * (1.16 + 0.38 * loud) * scale, -spin * 0.6);
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.4);
    halo.addColorStop(0, rgba(mix([122, 72, 38], c[0], rec * 0.55), 0.85));
    halo.addColorStop(1, rgba(mix([120, 60, 74], c[2], rec * 0.55), 0.4));
    g.fillStyle = halo;
    g.fill();

    this.shape(this.from ? cycle[this.from] : cookie9, cycle[(this.from + 1) % n], this.morph.x, r * (1 + 0.2 * loud) * scale, spin);
    const body = g.createConicGradient(spin, 0, 0);
    [c[0], c[1], c[2], c[0]].forEach((q, i) => body.addColorStop(i / 3, rgba(q)));
    g.fillStyle = body;
    g.fill();

    if (this.phase === "loading") {
      g.beginPath();
      g.arc(0, 0, r * 1.5, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.max(0.005, this.progress));
      g.strokeStyle = rgba(REST[1]);
      g.lineWidth = r * 0.07;
      g.lineCap = "round";
      g.stroke();
    }

    const icon = ((r * 0.72) / 24) * (1 + 0.12 * loud) * this.press.x;
    g.scale(icon, icon);
    g.translate(-12, -11.8);
    g.fillStyle = rgba(mix([58, 28, 8], [255, 255, 255], rec));
    g.fill(this.mic);
  }
}
