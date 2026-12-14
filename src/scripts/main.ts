import { Aurora } from "./aurora";
import { Orb } from "./orb";
import { initSections } from "./sections";
import { initStage } from "./stage";
import { megabytes, readRelease } from "../lib/release";

const lang = document.documentElement.lang;
const aurora = new Aurora(document.querySelector<HTMLCanvasElement>(".sky canvas")!);
const heroOrb = new Orb(document.querySelector<HTMLCanvasElement>(".try canvas")!);
const stageRoot = document.getElementById("stage")!;
initSections();
initStage(stageRoot, new Orb(stageRoot.querySelector("canvas")!), aurora);

// The lights hang behind the headline and over the stage; below it they sink and dim, so that reading is easy.
const portrait = matchMedia("(max-width: 760px), (max-aspect-ratio: 1)");
const hang = () => {
  const page = scrollY / innerHeight;
  const toStage = Math.max(0, Math.min(1, page));
  const below = Math.max(0, Math.min(1, (page - 1.15) / 0.7));
  const rest = portrait.matches ? 0.45 : 0.355;
  aurora.hem = (rest + (0.41 - rest) * toStage) * (1 - below) + 0.2 * below;
  aurora.gain = (1 - 0.35 * toStage) * (1 - below) + 0.2 * below;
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

// the page names the release it was built with; one question to GitHub catches a newer one
async function refresh() {
  const release = readRelease(await (await fetch(document.body.dataset.latest!, { credentials: "omit" })).json());
  if (!release) return;
  document.querySelector("[data-sha]")!.textContent = release.sha256;
  const sum = document.querySelector<HTMLElement>("[data-sum]")!;
  sum.textContent = sum.dataset.sum!.replace("{version}", release.version);
  for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-apk]")) {
    a.href = release.url;
    a.querySelector("small")!.textContent = a.dataset.meta!
      .replace("{version}", release.version)
      .replace("{size}", megabytes(release.bytes, lang));
  }
}
addEventListener("load", () => setTimeout(() => refresh().catch(() => {}), 1500));

