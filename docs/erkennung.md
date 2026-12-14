# Erkennung im Browser: was gemessen ist

Stand 14.12.2026, Chromium (Playwright, headless) auf einem Intel i7-1355U, mit freien Sprachaufnahmen
(LibriVox-Lesungen, Telefonaufnahmen). Nachmessen: `LAB=threads npx astro dev`, dann `node tests/bench.mjs <Ordner>`.

| Einstellung | Rechenzeit je Sekunde Ton | Längster Schritt |
| --- | --- | --- |
| 1 Kern, Deutsch | 59 bis 74 % | 2,4 s |
| 4 Kerne, Deutsch | 49 bis 58 % | 1,0 s |
| 1 Kern, Chromium auf 50 % eines Kerns gebremst | 73 bis 145 % | 3,5 s |

Unter 100 % hält die Erkennung mit. Ein deutlich langsameres Gerät schafft es mit einem Kern also nicht sicher. Darum
schaltet der Service Worker beim ersten Start der Demo mehrere Kerne frei (die Seite lädt dafür einmal neu), und auf
Telefonen läuft die sparsamere Einstellung von tinyasr.

Der ganze Ablauf (laden, sprechen, Netz weg, weiter sprechen, offline neu öffnen) läuft in beiden Sprachen:
`node tests/demo.mjs <Ordner> de`. Dabei gehen nur Abrufe von GitHub hinaus, nie Ton.

Noch nicht geprüft: ein echtes Telefon, Firefox, Safari, ein echtes Mikrofon.
