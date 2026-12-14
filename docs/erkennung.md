# Erkennung im Browser: was gemessen ist

Stand 14.12.2026, Chromium (Playwright, headless) auf einem Intel i7-1355U, mit freien Sprachaufnahmen
(LibriVox-Lesungen, Telefonaufnahmen). Nachmessen: `LAB=threads npx astro dev`, dann `node tests/bench.mjs <Ordner>`.

| Einstellung | Rechenzeit je Sekunde Ton | Längster Schritt |
| --- | --- | --- |
| 1 Kern, Deutsch | 59 bis 74 % | 2,4 s |
| 4 Kerne, Deutsch | 49 bis 58 % | 1,0 s |
| 1 Kern, Chromium auf 50 % eines Kerns gebremst | 73 bis 145 % | 3,5 s |

Auf dem SHIFTphone 8 (Android, Brave Beta, gleiche Aufnahmen in Sprechtempo, Laborseite ohne Nordlicht):

| Einstellung | Rechenzeit je Sekunde Ton | Längster Schritt | Größter Rückstand |
| --- | --- | --- | --- |
| 1 Kern, sparsam | 54 bis 80 % | 3,3 s | 1,4 s |
| 4 Kerne, sparsam (so läuft die Seite) | 42 bis 58 % | 0,9 s | 0,6 s |
| 4 Kerne, voll | 53 bis 80 % | 0,9 s | 0,7 s |

Unter 100 % hält die Erkennung mit. Ein deutlich langsameres Gerät schafft es mit einem Kern also nicht sicher. Darum
schaltet der Service Worker beim ersten Start der Demo mehrere Kerne frei (die Seite lädt dafür einmal neu), und auf
Telefonen läuft die sparsamere Einstellung von tinyasr.

Der ganze Ablauf (laden, sprechen, Netz weg, weiter sprechen, offline neu öffnen) läuft in beiden Sprachen:
`node tests/demo.mjs <Ordner> de`. Dabei gehen nur Abrufe von GitHub hinaus, nie Ton.

Noch nicht geprüft: ein echtes Mikrofon, Firefox, Safari.

## Prüfung der ganzen Seite (14.12.2026)

- Lighthouse mobil in Brave, örtlich gebaute Seite: Leistung 99 (deutsch) und 100 (englisch), Barrierefreiheit, Best
  Practices und SEO je 100. Erstes Laden 265 KB. Das Sprachmodell kommt erst nach dem Antippen.
- Demo mit vorgetäuschtem Mikrofon auf Deutsch und Englisch in Chromium, auch ohne Netz und mit absichtlich
  abgebrochenem Download. Es wird nichts gesendet, nur geladen.
- Angesehen in Chromium, in Firefox 162 (Computer) und in Brave auf einem SHIFTphone 8.
- **Nicht geprüft:** Safari und iPhone. Das Diktieren in Firefox.
