// The Material 3 Expressive shapes of the app's microphone (androidx MaterialShapes), as outlines in polar form: the
// radius at SAMPLES angles, so that any shape can turn into any other by blending radii.
export const SAMPLES = 240;
type Vertex = [x: number, y: number, round?: number];

const star = (n: number, inner: number, round: number): Vertex[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 ? inner : 1;
    return [Math.cos(a) * r, Math.sin(a) * r, round];
  });

/** Repeats a piece of outline around the centre of the unit square, every second time mirrored if asked to. */
function around(piece: Vertex[], reps: number, mirror = false): Vertex[] {
  const polar = piece.map(([x, y, round]) => ({ a: Math.atan2(y - 0.5, x - 0.5), d: Math.hypot(x - 0.5, y - 0.5), round }));
  const n = mirror ? reps * 2 : reps;
  const step = (2 * Math.PI) / n;
  const out: Vertex[] = [];
  for (let k = 0; k < n; k++)
    for (let j = 0; j < polar.length; j++) {
      const flip = mirror && k % 2 === 1;
      const i = flip ? polar.length - 1 - j : j;
      if (flip && i === 0) continue;
      const p = polar[i];
      const a = step * k + (flip ? step - p.a + 2 * polar[0].a : p.a);
      out.push([Math.cos(a) * p.d, Math.sin(a) * p.d, p.round]);
    }
  return out;
}

/** Rounds the corners and reads off the radius at every angle, scaled so that the furthest point is at 1. */
function outline(v: Vertex[]): Float32Array {
  const n = v.length;
  const at = (i: number) => v[(i + n) % n];
  const corner = v.map((p, i) => {
    const a = at(i - 1);
    const b = at(i + 1);
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la];
    const ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2;
    return { p, ua, ub, half, next: lb, cut: (p[2] ?? 0) / Math.tan(half) };
  });
  // where two roundings do not fit on their edge, both shrink
  const fit = corner.map((c, i) => Math.min(1, c.next / (c.cut + corner[(i + 1) % n].cut || 1e-9)));
  const line: [number, number][] = [];
  corner.forEach((c, i) => {
    const cut = c.cut * Math.min(fit[i], fit[(i - 1 + n) % n]);
    if (cut < 1e-6) return void line.push([c.p[0], c.p[1]]);
    const round = cut * Math.tan(c.half);
    const k = ((4 / 3) * Math.tan((Math.PI / 2 - c.half) / 2) * round) / cut;
    const P = (u: number[], f: number) => [c.p[0] + u[0] * cut * f, c.p[1] + u[1] * cut * f];
    const [p0, p1, p2, p3] = [P(c.ua, 1), P(c.ua, 1 - k), P(c.ub, 1 - k), P(c.ub, 1)];
    for (let s = 0; s <= 14; s++) {
      const t = s / 14;
      const w = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      line.push([0, 1].map((d) => w[0] * p0[d] + w[1] * p1[d] + w[2] * p2[d] + w[3] * p3[d]) as [number, number]);
    }
  });
  const r = new Float32Array(SAMPLES);
  for (let s = 0; s < SAMPLES; s++) {
    const a = (2 * Math.PI * s) / SAMPLES;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < line.length; i++) {
      const [x1, y1] = line[i];
      const [x2, y2] = line[(i + 1) % line.length];
      const c1 = dx * y1 - dy * x1;
      const c2 = dx * y2 - dy * x2;
      if (c1 > 0 === c2 > 0) continue;
      const f = c1 / (c1 - c2);
      r[s] = Math.max(r[s], dx * (x1 + (x2 - x1) * f) + dy * (y1 + (y2 - y1) * f));
    }
  }
  const max = Math.max(...r);
  return r.map((q) => q / max);
}

export const cookie9 = outline(star(9, 0.8, 0.5));
/** In the app's order. */
export const cycle = [
  cookie9,
  outline(around([[0.193, 0.277, 0.053], [0.176, 0.055, 0.053]], 10)), // soft burst
  outline(around([[0.5, 0.036], [0.758, -0.101, 0.209]], 8)), // clover
  outline(star(12, 0.8, 0.5)),
  outline(around([[0.37, 0.187], [0.416, 0.049, 0.381], [0.479, 0.001, 0.095]], 8, true)), // flower
  outline(star(8, 0.8, 0.15)), // sunny
  outline(
    around(
      [
        [0.5, 0.053], [0.545, -0.04, 0.405], [0.67, -0.035, 0.426], [0.717, 0.066, 0.574], [0.722, 0.128], [0.777, 0.002, 0.36],
        [0.914, 0.149, 0.66], [0.926, 0.289, 0.66], [0.881, 0.346], [0.94, 0.344, 0.126], [1.003, 0.437, 0.255],
      ],
      2,
      true,
    ),
  ), // puffy
];
