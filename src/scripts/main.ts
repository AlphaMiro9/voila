import { Aurora } from "./aurora";
import { Orb } from "./orb";
import { initStage } from "./stage";
import { megabytes, readRelease } from "../lib/release";

const lang = document.documentElement.lang;
const aurora = new Aurora(document.querySelector<HTMLCanvasElement>(".sky canvas")!);
const heroOrb = new Orb(document.querySelector<HTMLCanvasElement>(".try canvas")!);
const stageRoot = document.getElementById("stage")!;
initStage(stageRoot, new Orb(stageRoot.querySelector("canvas")!), aurora);

// the lights hang low behind the headline and rise over the stage, so that its words stand on dark ground
const hang = () => {
  const p = Math.max(0, Math.min(1, scrollY / innerHeight));
  const rest = matchMedia("(max-width: 760px), (max-aspect-ratio: 1)").matches ? 0.45 : 0.355;
  aurora.hem = rest + (0.41 - rest) * p;
  aurora.gain = 1 - 0.35 * p;
  aurora.wake();
};
addEventListener("scroll", hang, { passive: true });
hang();

const tryIt = document.querySelector<HTMLAnchorElement>("[data-try]")!;
tryIt.addEventListener("click", (ev) => {
  ev.preventDefault();
  stageRoot.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  stageRoot.querySelector<HTMLButtonElement>("[data-orb]")!.focus({ preventScroll: true });
});
tryIt.addEventListener("pointerdown", () => (heroOrb.pressed = true));
for (const e of ["pointerup", "pointerleave"]) tryIt.addEventListener(e, () => (heroOrb.pressed = false));

for (const a of document.querySelectorAll<HTMLAnchorElement>("a[data-lang]"))
  a.addEventListener("click", () => {
    try {
      localStorage.setItem("voila-lang", a.dataset.lang!);
    } catch {}
  });

// the page names the release it was built with; one question to GitHub catches a newer one
async function refresh() {
  const release = readRelease(await (await fetch(document.body.dataset.latest!, { credentials: "omit" })).json());
  if (!release) return;
  for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-apk]")) {
    a.href = release.url;
    a.querySelector("small")!.textContent = a.dataset.meta!
      .replace("{version}", release.version)
      .replace("{size}", megabytes(release.bytes, lang));
  }
}
addEventListener("load", () => setTimeout(() => refresh().catch(() => {}), 1500));

