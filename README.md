# Voilà Website

[<img src="docs/website.svg" alt="Voilà Speech: try it right in your browser" height="76">](https://alphamiro9.github.io/voila/)

Landing page for [Voilà Speech](https://github.com/AlphaMiro9/Voila-Speech), the offline voice keyboard for Android, in
65 languages. Visitors can try the recognition with their own voice in 74 languages, right in the browser.

Built with [Astro](https://astro.build) as plain static files. No cookies, no statistics, no third-party scripts or fonts.

## Work on it

```
npm ci
npm run dev        # http://localhost:4321/voila/ and e.g. /voila/de/, the bare recognition at /voila/lab/
npm run check
npm run build
npm run preview -- --port 4322
npm test           # against the preview; needs: npx playwright install chromium
```

| To change | Edit |
| --- | --- |
| Words | `src/i18n/page.json` (a missing text falls back to English) |
| Words, pictures and models taken over from the app | `tools/texts.py` writes `src/i18n/app.json`, `src/data/models.json` |
| Sections and their order | `src/components/`, `Landing.astro` |
| The look | `src/styles.css` |
| Recognition in the browser | `src/engine/` |
| App pictures | `src/assets/shots/` (real captures) |
| The buttons to the site in README files | `tools/button.py` |
| Fonts (again after new words), share pictures | `tools/font.py`, `tools/og.mjs` |

Version, size and checksum of the app come from its latest GitHub release: at build time, once a day through the
workflow, and in the visitor's browser. `src/data/release.json` is the fallback.

More tests, run by hand: `tests/overlap.mjs` (nothing covers anything, all languages, 16 sizes), `tests/demo.mjs` (the whole demo with a pretended microphone, also offline),
`tests/bench.mjs` (speed), `tests/shots.mjs` and `tests/sections.mjs` (pictures). Plan and measurements, in German:
[docs/plan.md](docs/plan.md), [docs/erkennung.md](docs/erkennung.md).

## License

GPL-3.0, see [LICENSE](LICENSE). The recognition is [tinyasr](https://github.com/dkaraush/tinyasr) (GPL-3.0), the font
[Google Sans Flex](src/assets/GoogleSansFlex-OFL.txt) (OFL). The Zapstore badge belongs to Zapstore.
