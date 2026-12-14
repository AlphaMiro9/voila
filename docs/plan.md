# Plan: Landingpage für Voilà Speech

## Context

Voilà Speech 0.6.0 gibt es im Zapstore und auf GitHub, aber keine Seite, die die App verkauft. Das Repository ist technisch und deutsch. Ziel ist eine Website, die in fünf Sekunden überzeugt und zu zwei Knöpfen führt: **Zapstore** und **APK direkt**. Sie bekommt ein eigenes Repository, läuft über GitHub Pages und entsteht in einem eigenen Chat.

**Von dir entschieden:** Adresse `alphamiro9.github.io/voila`, dunkle Bühne, Englisch und Deutsch, echte Erkennung im Browser.

**Geprüft:** Die echte Erkennung ist machbar. [tinyasr](https://github.com/dkaraush/tinyasr), die Technik hinter Voilà, liefert fertige Browser-Fassungen (rund 0,8 MB) und eine eigene Demo-Seite. Die Sprachmodelle lassen sich von GitHub in eine fremde Seite laden (CORS ist offen). Deutsch und Englisch sind je ein Modell mit rund 32 MB.

## Die Idee

**„Glaub uns nicht. Sprich.“** Andere Seiten behaupten, dass ihre App gut ist. Diese lässt den Besucher sofort sprechen, und sein Satz erscheint in großer Schrift auf der Bühne. Dann der Beweis: *„Jetzt schalte dein Internet aus und sprich weiter.“* Die Seite merkt, dass sie offline ist, das Licht wechselt, und es schreibt weiter. Das ist das Verkaufsargument der App zum Selbsterleben.

## Die Seite von oben nach unten

1. **Auftritt.** „Du sprichst. Es *schreibt*.“ / „You speak. It *writes*.“ Nachtschwarz mit dem Nordlicht der Store-Bilder (Mauve bis Bernstein). In der Mitte das lebendige Mikrofon aus der App, das seine Form wechselt und pulsiert. Darunter sofort beide Knöpfe: das Zapstore-Badge und „APK herunterladen“ mit Version und Größe.
2. **Sprich jetzt.** Tipp aufs Mikrofon, klare Ansage „einmalig 32 MB laden, deine Stimme bleibt in diesem Browser“, dann schreibt es live und groß mit. Danach der Offline-Beweis und wieder beide Knöpfe. Wer nicht sprechen will oder einen zu schwachen Browser hat, sieht eine gekennzeichnete Vorführung.
3. **Überall im Telefon.** Beim Scrollen wechselt ein Telefon zwischen echten Aufnahmen: Tastatur in jedem Textfeld, Emoji, Spracheingabe für Apps, Kachel.
4. **Deine Stimme geht nirgendwohin.** Der Weg der Aufnahme als Linie, die am Rand des Telefons endet. Keine Cloud, kein Konto, kein Tracking, mit Verweis auf den offenen Quellcode.
5. **65 Sprachen.** Eine bewegte Wand, auf der „Du sprichst. Es schreibt.“ in jeder Sprache und Schrift steht. Antippen zeigt sie groß, arabische und hebräische Schrift richtig herum.
6. **In einer Minute startklar.** Zapstore oder APK, Tastatur einschalten, sprechen. Für die APK: Hinweis zur Installationserlaubnis, Prüfsumme und Schlüssel zum Aufklappen. Am Computer zusätzlich ein QR-Code fürs Telefon.
7. **Fragen, Spenden, Fuß.** Kurze ehrliche Antworten, Buy Me a Coffee, Quellcode, Datenschutz.

Am Telefon bleibt beim Scrollen eine schmale Leiste mit beiden Knöpfen sichtbar.

**Ehrlich bleiben:** keine erfundenen Bewertungen, Nutzerzahlen oder Genauigkeitswerte, kein F-Droid-Badge vor der Aufnahme dort.

## Umsetzung

**Neues Repository** `AlphaMiro9/voila` (öffentlich, GPL-3.0, weil der Erkennungskern GPL ist), Ordner `/home/ai/voila`. Astro erzeugt fertige statische Seiten: `/voila/` (Englisch) und `/voila/de/`. Beim ersten Besuch zählt die Browsersprache, danach die eigene Wahl.

- **Texte** in `src/i18n/{en,de}.json`, Deutsch und Englisch jeweils eigenständig formuliert.
- **Mikrofon:** nach `app/src/main/kotlin/app/voilaspeech/ui/voice/VoiceOrb.kt` in Canvas nachgebaut (Formenfolge, Federung, Ringe, Schein). Nordlicht als kleiner WebGL-Shader mit Standbild als Ersatz.
- **Demo:** `tinyasr*.wasm` auf einen festen tinyasr-Commit festgelegt, Prüfsummen im Repository. Modelle `fr-de` und `en-es-it-pt` vom selben Commit, mit Fortschrittsanzeige, per Prüfsumme geprüft und im Browser gespeichert. Erkennung im Web Worker. Mehrere Kerne brauchen auf GitHub Pages einen Service Worker nach dem Vorbild von tinyasrs `web/sw.js`; ohne ihn läuft ein Kern.
- **APK-Link:** Beim Bauen holt die Seite das neueste fertige Release von `AlphaMiro9/Voila-Speech` und schreibt Link, Version, Größe und Prüfsumme fest hinein. Beim Öffnen gleicht sie das einmal mit GitHub ab, und der Workflow baut sie täglich neu. Am Voilà-Repository ist dafür nichts zu ändern.
- **Übernommen aus Voilà:** `docs/get-it-on-zapstore.svg`, Symbol, Aufnahmen aus `fastlane/metadata/android/{en-US,de-DE}/images/`, Titel aller Sprachen aus `store-listing/*/copy.json`, Farbwelt aus `store-listing/theme.css`.
- **Keine Cookies, keine Statistik, keine fremden Schriften.** Nur GitHub wird angesprochen. Das steht so im Datenschutz-Text.
- **Workflow** `.github/workflows/pages.yml`: bauen, prüfen, veröffentlichen. Jede Änderung per Branch und Pull Request, wie bei Voilà.

## Ablauf

1. **Ich (nach deinem Ja):** leeres Repository und Ordner anlegen, diesen Plan dort als `docs/plan.md` ablegen, den neuen Chat „Voilà Website“ starten. Dieser Chat bleibt für die App.
2. **Website-Chat, zuerst das Risiko:** eine nackte Seite, die am Computer und auf deinem Telefon Deutsch und Englisch live erkennt. Ist das Telefon zu langsam, startet dort die Vorführung mit Erkennung auf Wunsch.
3. **Auftritt und Demo fertig gestalten,** dir Bilder und eine lokale Vorschau zeigen. Erst nach deiner Freigabe der Rest.
4. **Alle Abschnitte, beide Sprachen,** Feinschliff, Pull Request.
5. **Live schalten nur nach deinem Ja.** Danach die Adresse im Voilà-Repository eintragen (README und Website-Feld), ebenfalls nach deinem Ja.

**Von dir brauche ich vor dem Start der Seite:** die Entscheidung, ob ein Impressum hinein soll und mit welchen Angaben. Ob du eines brauchst, kann ich nicht verbindlich sagen. Deinen Namen oder deine E-Mail schreibe ich nicht von selbst auf die Seite.

## Prüfung

- **Demo:** automatischer Test in Chromium mit Beispielaufnahmen in beiden Sprachen, auch mit getrenntem Netz. Dazu von Hand am Android-Telefon, in Firefox und, soweit verfügbar, Safari.
- **Knöpfe:** Zapstore-Link und APK-Link laden wirklich 0.6.0, Prüfsumme stimmt; Nachstellen einer neueren Version und eines GitHub-Ausfalls.
- **Aussehen:** 360, 768, 1440 und 1920 Pixel Breite, beide Sprachen, ohne JavaScript, mit reduzierter Bewegung, nur per Tastatur.
- **Tempo:** Lighthouse mobil mindestens 95 in allen Bereichen, erster Aufruf unter 500 KB. Die 32 MB laden ausschließlich nach Zustimmung.
- **Privatsphäre:** Netzwerkprotokoll beim Sprechen zeigt keine Übertragung von Ton.

## Nachtrag (15.12.2026): alle Sprachen, ruhigere Seite

- Die Seite gibt es in allen 65 Sprachen der App, die Bühne erkennt 74. Texte, Bilder und Modelle kommen aus der App
  (`tools/texts.py`), nur `src/i18n/page.json` gehört allein der Seite.
- Je Ansicht eine Handlung und wenig Text. Die Wand der Sprachen läuft weiter und führt zur Seite in der Sprache.
- Auf schmalen Bildschirmen: Überschrift, Mikrofon, ein Satz, zwei Knöpfe. Der QR-Code steht nur am Computer.
- `tests/overlap.mjs` sucht in jeder Sprache und 16 Größen nach Text, der anderen Text verdeckt oder hinausragt.
