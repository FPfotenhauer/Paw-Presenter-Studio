# Abhängigkeiten und Lizenzen

Stand: 31.12.2026. Ermittelt aus den installierten Paketen (`package.json`-Lizenzfeld). Keine rechtliche Beurteilung.

## Im ausgelieferten Code

| Paket | Version | Lizenz | Wo | Eignung |
|---|---|---|---|---|
| vue | 3.5.48 | MIT | nur Editor | Vorgabe des Projekts |
| fflate | 0.8.4 | MIT | nur Editor (Archiv) | keine eigenen Abhängigkeiten, synchrone API mit Eintragsfilter für Größenlimits; offline bündelbar |

Der **Player und die exportierte HTML-Datei enthalten keinerlei Drittanbieter-Code.**

## Entwicklungswerkzeuge (nicht ausgeliefert)

| Paket | Version | Lizenz |
|---|---|---|
| vite, @vitejs/plugin-vue | 8.4.6, 6.1.2 | MIT |
| typescript | 6.0.x | Apache-2.0 |
| vue-tsc | 3.4.5 | MIT |
| vitest, happy-dom | 5.1.2, 21.0.4 | MIT |
| @playwright/test | 1.66.1 | Apache-2.0 |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-vue, globals | 10.17.0 / 10.0.1 / 8.79.0 / 10.14.0 / 17.15.1 | MIT |
| @types/node | 24.x | MIT |

Zusammenfassung des gesamten installierten Baums (174 Pakete): MIT 136, Apache-2.0 18, ISC 7, BSD-2-Clause 7, BSD-3-Clause 2, BlueOak-1.0.0 2, **MPL-2.0 2** (`lightningcss`, transitive Build-Abhängigkeit von Vite; wird nicht in Auslieferungsartefakte eingebunden, Datei-Copyleft betrifft den eigenen Code nicht).

Playwright lädt Browserbinärdateien (Chromium, Firefox) separat herunter; deren Lizenzen sind nicht Teil des Repositorys.

## Prüfregel

Neue Abhängigkeiten werden vor Aufnahme nach Eignung, konkreter Version, Lizenz und Offline-Bundlefähigkeit beurteilt und hier sowie in [ADR-008](adr/ADR-008-pakete-und-abhaengigkeiten.md) vermerkt.
