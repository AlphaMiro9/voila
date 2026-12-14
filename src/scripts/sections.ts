// The quieter parts of the page: the phone that follows the stories, the voice line, the languages, the bar on phones.
const all = <T extends Element>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

export function initSections() {
  // the story in the middle of the screen decides what the phone shows
  const shots = all<HTMLImageElement>(".device img");
  const stories = all<HTMLElement>(".stories article");
  const middle = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const now = stories.indexOf(e.target as HTMLElement);
        stories.forEach((s, i) => s.classList.toggle("on", i === now));
        shots.forEach((s, i) => s.classList.toggle("on", i === now));
      }
    },
    { rootMargin: "-50% 0px -50% 0px" },
  );
  stories.forEach((s) => middle.observe(s));

  const draw = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("drawn");
      draw.disconnect();
    },
    { threshold: 0.6 },
  );
  draw.observe(document.querySelector(".private svg")!);

  // the wall runs only while it can be seen
  const wall = document.querySelector<HTMLElement>("[data-wall]")!;
  for (const ul of all("ul", wall)) {
    const copy = ul.cloneNode(true) as HTMLElement;
    copy.setAttribute("aria-hidden", "true");
    all("button", copy).forEach((b) => b.setAttribute("tabindex", "-1"));
    ul.after(copy);
  }
  new IntersectionObserver(([e]) => wall.classList.toggle("run", e.isIntersecting)).observe(wall);
  const big = document.querySelector<HTMLElement>("[data-big]")!;
  wall.addEventListener("click", (ev) => {
    const b = (ev.target as Element).closest("button");
    if (!b) return;
    big.lang = b.lang;
    big.dir = b.dir;
    big.querySelector("[data-phrase]")!.innerHTML = b.innerHTML;
    big.querySelector("[data-name]")!.textContent = b.dataset.here!;
    big.animate?.({ opacity: [0, 1] }, 250);
  });

  // on phones both buttons stay within reach, unless they are on screen anyway or the stage needs the room
  const bar = document.querySelector<HTMLElement>("[data-bar]")!;
  const near = new Set<Element>();
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? near.add(e.target) : near.delete(e.target);
    const show = !near.size;
    bar.classList.toggle("on", show);
    bar.inert = !show;
  });
  for (const el of all(".hero, .stage, .get, footer")) watch.observe(el);
}
