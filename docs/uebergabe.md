# Zwischenstand: alle Sprachen (wird vor dem Pull Request gelöscht)

Auftrag des Nutzers: Seite in alle 65 Sprachen übersetzen, alle Sprachmodelle in die Demo, keine Überlappungen, niemanden
überfordern. Branch `claude/all-languages`. Zusammenführen und live schalten erst, wenn der Nutzer es sagt.

## Fertig
- `tools/texts.py`: holt App-Texte (65 Sprachen) nach `src/i18n/app.json` und 37 Modelle (74 Sprachen) nach `src/data/models.json`.
- `src/engine/{types,assets}.ts` nutzen `models.json`. App-Bilder je Sprache in `src/assets/shots/<code>-{keyboard,everywhere,emoji}.webp`.
- Test aller Modelle mit echten Aufnahmen: `tests/bench.mjs <scratchpad>/all http://localhost:4323/voila/lab 4`, Ergebnis
  in `<scratchpad>/all.log` (Scratchpad: `/tmp/claude-1001/s/340876218710/scratchpad`, Aufnahmen aus FLEURS, kein tt/ba/tk/kmr).

## Offen
1. `src/i18n/page.json`: eigene Seitentexte je Sprache, Schlüssel: lead, try, apk, stage ("Satz|Satz"), watch, dare, offline,
   slow, demo, result, nothing, unsupported, setup, qr, check, install, faq, q1 a1 (Kosten) q2 a2 (Fehler) q3 a3 (Telefone),
   coffee, source, privacy, bug, p1 p2 p3 (Datenschutz), machine ("maschinell übersetzt"). Rest kommt aus `app.json`.
2. Seite entschlacken: 3 Telefon-Geschichten, 3 Schritte nur mit Titel, 3 Fragen; Auswahlmenü (select) für die Seitensprache,
   ruhige Liste aller Sprachnamen als Links statt der laufenden Wand; Demo-Sprache als select mit 74 Sprachen.
3. Layout im Fluss statt absolut: Orb neben "Es schreibt", Überschrift passt sich der Breite an, Bühne `min-height` statt
   `height` (Überschrift lag auf niedrigen Bildschirmen unter dem Knopf). RTL (ar fa he ur) mit logischen Eigenschaften,
   Buchstaben nur bei lateinischer Schrift einzeln animieren, mehr Zeilenhöhe für hohe Schriften.
4. Schrift: `tools/font.py` für alle lateinischen Buchstaben neu schneiden (Vietnamesisch fehlt in der Schrift: Systemschrift).
5. Adressen: `/` en, `/de/`, sonst `/<code>/`; `/privacy/`, `/de/datenschutz/` bleiben, sonst `/<code>/privacy/`. hreflang, Teilbilder.
6. Prüfen: `<scratchpad>/overlap.mjs <url> <sprachen>` (in tests/ übernehmen), `npm test`, `tests/demo.mjs`, Bilder ansehen. Dann Pull Request.
