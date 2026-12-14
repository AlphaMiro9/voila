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

## Alle Sprachmodelle (15.12.2026)

Auf der Bühne stehen 74 Sprachen zur Wahl. 70 davon liefen im Browser mit je ein oder zwei freien Aufnahmen
(FLEURS, omnilingual), zusammen mit anderen Arbeiten auf demselben Rechner. Alle schreiben in der richtigen Sprache und
werden, bis auf die Ausnahmen unten, in der erwarteten Schrift ausgegeben. Zwei Aufnahmen sagen nichts über die
Genauigkeit einer Sprache aus, sie zeigen nur, dass das Modell geladen wird und arbeitet. „Abweichung“ zählt auch
Ziffern statt Zahlwörtern und andere Schreibweisen.

| Sprache | Abweichung | Rechenzeit je Sekunde Ton |
| --- | --- | --- |
| af | 27 % | 81 % |
| am | 25 % | 84 % |
| ar | 10 % | 72 % |
| as | 12 % | 97 % |
| az | 5 % | 54 % |
| be | 0 % | 93 % |
| bg | 0 % | 83 % |
| bn | 5 % | 90 % |
| bs | 10 % | 74 % |
| ckb | 30 % | 96 % |
| cs | 0 % | 58 % |
| da | 16 % | 95 % |
| de | 10 % | 76 % |
| el | 0 % | 93 % |
| en | 11 % | 79 % |
| es | 3 % | 48 % |
| et | 33 % | 88 % |
| fa | 13 % | 62 % |
| fi | 14 % | 79 % |
| fr | 26 % | 49 % |
| gu | 10 % | 90 % |
| he | 11 % | 91 % |
| hi | 14 % | 50 % |
| hr | 19 % | 83 % |
| hu | 12 % | 73 % |
| hy | 20 % | 87 % |
| id | 30 % | 42 % |
| is | 7 % | 95 % |
| it | 0 % | 78 % |
| ja | 21 % | 62 % |
| ka | 10 % | 79 % |
| kk | 4 % | 76 % |
| km | 14 % | 41 % |
| kn | 7 % | 87 % |
| ko | 11 % | 85 % |
| ky | 5 % | 85 % |
| lo | 18 % | 84 % |
| lt | 10 % | 82 % |
| lv | 7 % | 78 % |
| mk | 15 % | 79 % |
| ml | 13 % | 86 % |
| mn | 3 % | 68 % |
| mr | 15 % | 51 % |
| ms | 6 % | 49 % |
| my | 2 % | 63 % |
| nl | 13 % | 82 % |
| no | 27 % | 110 % |
| or | 7 % | 94 % |
| pa | 8 % | 94 % |
| pl | 3 % | 52 % |
| pt | 13 % | 47 % |
| ro | 5 % | 82 % |
| ru | 13 % | 46 % |
| si | 7 % | 97 % |
| sk | 6 % | 46 % |
| sl | 5 % | 86 % |
| sq | 48 % | 95 % |
| sr | 0 % | 80 % |
| sv | 0 % | 76 % |
| ta | 6 % | 83 % |
| te | 10 % | 93 % |
| tg | 0 % | 77 % |
| th | 2 % | 83 % |
| tr | 18 % | 50 % |
| uk | 18 % | 48 % |
| ur | 10 % | 56 % |
| uz | 58 % | 70 % |
| vi | 3 % | 91 % |
| yue | 3 % | 88 % |
| zh | 23 % | 102 % |

- **Nicht geprüft,** weil freie Aufnahmen fehlten: Baschkirisch (ba), Tatarisch (tt), Turkmenisch (tk), Kurmandschi (kmr).
- Usbekisch kam einmal in kyrillischer statt lateinischer Schrift, Chinesisch einmal in traditionellen Zeichen.
- Die Übersetzungen der Seite hat kein Muttersprachler geprüft. Das steht im Fuß jeder übersetzten Seite.
