# ADR-013: Designpaket-Archiv `.hdesign` und Paketbibliothek

**Status:** Akzeptiert (Umsetzung des Projektverantwortlichen-Auftrags) · **Anforderungen:** CD-01, CD-07, CD-08, CD-10, Q-05, Q-10 · **arc42:** §8.4 · **ergänzt:** ADR-005

## Kontext
Institutionen sollen eigene Vorgaben als Designpaket nachladen können, ohne Code zu ändern. Bisher gab es nur das eingebaute Beispielpaket. Pakete sind externe, unvertrauenswürdige Dateien (Q-05).

## Optionen
1. Nur JSON-Datei: Logos müssten als Base64 eingebettet werden; große, unlesbare Dateien.
2. **ZIP `.hdesign`** analog `.hpres`: `manifest.json` plus `assets/`. Gleiche geprüfte Infrastruktur (fflate, Limits, Eintrags-Allowlist, Hashprüfung).
3. Grafischer Paketeditor: gewünscht (CD-11), aber nicht MVP.

## Entscheidung
Option 2. `@pps/project-storage` bietet `saveDesignPack`/`loadDesignPack` (`format: "pps-design-pack"`, `formatVersion: 1`). Das Paket wird mit derselben Laufzeitvalidierung wie der Snapshot im Projekt gelesen (`validateDesignPack`); Assets werden gegen Größe, Signatur und `sha256` geprüft; nur vollständig gültige Pakete werden übernommen.

Im Editor gibt es eine **Paketbibliothek** im Arbeitsspeicher: vier fiktive Beispielpakete, nachgeladene Pakete und „Ohne Designpaket“. Ein Projekt verwendet ein Paket ausschließlich als Snapshot-Kopie; der Wechsel ist eine ausdrückliche Aktion (`ChangeDesignPack`, ADR-012). Pakete mit gleicher ID und Version werden beim Import ersetzt. Export: ausgewähltes Bibliothekspaket oder Snapshot des Projekts.

Authoring ist deklarativ (CD-08): Beispielpaket exportieren, `manifest.json` und Logos ändern, neu packen; Anleitung in [design-pack-format.md](../design-pack-format.md).

## Folgen
- Die Bibliothek ist nicht persistent (ADR-006, IndexedDB, offen). Nach dem Neuladen müssen Pakete erneut importiert werden; Projektdateien sind davon unberührt, da sie ihren Snapshot enthalten.
- Schriften werden nur über Namen referenziert; keine eingebetteten Schriftdateien (CD-10 offen).
- Keine Upgrade-Vorschau bei Versionswechsel (CD-07 offen): Der Wechsel zeigt vorab nur einen Hinweis, welche Referenzen bereinigt werden.
- Mitgelieferte Logos sind selbst erzeugte, frei erfundene Platzhalter (`scripts/generate-assets.mjs`).
