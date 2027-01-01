# Paw-Presenter-Studio

**Arbeitstitel · Repository: Paw-Presenter-Studio · Stand: 31.12.2026**

Ein quelloffen konzipierter Hybrid-Editor zur Erstellung von browserbasierten Präsentationen. Präsentationen können als eigenständige HTML-Datei exportiert und ohne installierte Präsentationssoftware abgespielt werden.

## Vision

Eine Präsentation ist nicht zwangsläufig eine lineare Abfolge von Folien. Das Studio verbindet:

- klassische Folienpräsentation mit Tastatur- und Vollbildsteuerung,
- kontinuierlich scrollbare Präsentationen und visuelle Timelines,
- frei navigierbare Boards mit Schwenken, Zoom und geführten Kamerapositionen,
- grafische Bearbeitung sowie Markdown und später weitere strukturierte Webinhalte,
- wiederverwendbare Corporate-Design-Pakete für institutionelle Gestaltungsvorgaben.

Der Editor soll für Anwender ohne Programmierkenntnisse nutzbar sein und zugleich Entwicklern erweiterte Gestaltungsmöglichkeiten bieten.

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [Anforderungen](docs/anforderungen.md) | Produktziele, MVP, funktionale und nichtfunktionale Anforderungen, Akzeptanzkriterien |
| [arc42-Architektur](docs/arc42/arc42.md) | Alle zwölf arc42-Kapitel einschließlich Architekturentscheidungen, Datenmodell, Laufzeit und Qualitätszielen |
| [Implementierungsplan und Stand](docs/implementierungsplan.md) | Risiken, Spike-Ergebnisse, Umsetzungsstand je Anforderungs-ID, nächste Schritte |
| [ADRs](docs/adr/README.md) | Getroffene und offene Architekturentscheidungen |
| [Designpaket-Format](docs/design-pack-format.md) | Minimaler Aufbau eines Corporate-Design-Pakets |
| [Abhängigkeiten](docs/abhaengigkeiten.md) | Verwendete Bibliotheken und Lizenzen |
| [AGENTS.md](AGENTS.md) | Verbindliche Arbeitsregeln für KI-gestützte Entwicklungswerkzeuge |

## Status

**Vertikaler Schnitt (Phase 0–1) ist lauffähig, aber kein fertiges MVP.** Der Prototyp belegt die Architektur: ein Beispielprojekt je Navigationsmodus (Folien, Scroll mit Timeline, Board), ein gemeinsamer Renderer, ein fiktives Designpaket mit blockierender Regel, Projektarchiv-Roundtrip und ein eigenständiger HTML-Export, der unter `file://` ohne Netzwerk läuft.

**Noch nicht vorhanden** (Auswahl, vollständig in [docs/implementierungsplan.md](docs/implementierungsplan.md)): Designpaket-Import/-Upgrade, visuelle Regressionstests, Leistungsmessung, WebKit-/Mobilgeräte-Tests. Es gibt noch **keinen automatischen Entwurf**: Bitte regelmäßig „Projekt speichern“ nutzen (die Oberfläche zeigt „ungespeichert“ an).

## Schnellstart

Voraussetzungen: Node.js ≥ 22.12 und npm (getestet mit Node 24.24.0, npm 11.21.3).

```bash
npm ci                    # Abhängigkeiten gemäß package-lock.json
npm run dev               # baut zuerst den Player, startet den Editor auf http://localhost:5173
```

Im Editor: **Neue Präsentation** legt ein Projekt an (Titel, Startfolie, Designpaket optional). Das Programm startet mit einer leeren Präsentation (das Beispielprojekt lädst du über „Beispiel“). In der Seitenleiste wechselst du per Reiter zwischen **Szenen** und **Werkzeugen**; mit den Werkzeugen fügst du Text, Markdown und Bilder ein und platzierst sie per Maus, Tastatur oder Zahlenfeldern. **Vorschau** startet denselben Player wie der Export. **HTML exportieren** lädt die eigenständige Datei herunter (Doppelklick öffnet sie ohne Netz). **Projekt speichern/öffnen** nutzt das portable Archiv `.hpres`.

### Prüfungen

```bash
npm run lint              # ESLint inkl. Paketgrenzen und Verbot unsicherer DOM-Senken
npm run typecheck         # vue-tsc, TypeScript strict
npm run test              # Vitest: Unit- und Integrationstests
npm run build             # baut Player-Bundle und Editor (apps/editor/dist)
npx playwright install chromium firefox   # einmalig: Browser für E2E
npm run test:e2e          # Playwright gegen den Produktions-Build, Chromium und Firefox
```

`npm run test:e2e` baut den Editor selbst und legt die zuletzt exportierte Beispielpräsentation unter `test-results/exports/` ab. Dort entstehen auch Screenshots der Wiedergabe je Test. Die E2E-Tests öffnen die heruntergeladene Datei in einem frischen Kontext mit abgeschaltetem Netzwerk über `file://`.

### Getestet mit

Node 24.24.0, npm 11.21.3, Playwright 1.66.1 mit Chromium 161.0.8219.4 und Firefox 162.0.1 unter Linux. WebKit/Safari, iOS und Android wurden **nicht** geprüft.

## Projektstruktur

```text
apps/editor/          Vue-Editor (Oberfläche, Store-Adapter, Meldungstexte)
packages/model        Typen, Laufzeitvalidierung, Migrationsmechanismus, Grenzwerte
packages/design       Tokenauflösung, Vorlagen-Instanziierung, Regelprüfung
packages/renderer     Gemeinsamer DOM-Szenenrenderer, sicheres Markdown, Szenen-CSS
packages/player       Navigation (Folien, Scroll, Board), Kameramathematik, Standalone-Bundle
packages/editor-core  Typisierte Dokument-Commands
packages/project-storage  Projektarchiv .hpres (ZIP, begrenzt und validiert)
packages/export-html  Playerdaten, HTML-Template, CSP, Exportprüfung
examples/             Beispielprojekt, fiktives Designpaket, generierte Testassets
tests/e2e/            Playwright-Tests
```

## Bekannte Einschränkungen

- Autosave sichert nur einen Entwurf pro Browserprofil lokal (IndexedDB); „Projekt speichern“ (`.hpres`) bleibt der portable Sicherungsweg.
- Markdown nur als sicherer Teilsatz (keine Tabellen/Bilder), siehe [ADR-007](docs/adr/ADR-007-markdown.md).
- Der Export verwendet nur die Systemschrift; Schrifteinbettung folgt mit der Rechteprüfung (CD-10).
- Designregeln schützen vor Versehen, sie sind keine manipulationssichere Zugriffskontrolle.

## Lizenz

Der eigene Code steht unter der **BSD-3-Clause-Lizenz** (siehe [LICENSE](LICENSE), [ADR-009](docs/adr/ADR-009-lizenz.md)). Abhängigkeiten, Schriften, Medien und Corporate-Design-Materialien sind getrennt hinsichtlich ihrer Nutzungs- und Weitergaberechte zu prüfen; Übersicht in [docs/abhaengigkeiten.md](docs/abhaengigkeiten.md).
