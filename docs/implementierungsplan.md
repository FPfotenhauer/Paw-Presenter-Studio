# Implementierungsplan und Umsetzungsstand – Phase 0–1

Stand: 31.12.2026 · Bezug: [Anforderungen](anforderungen.md), [arc42](arc42/arc42.md), [ADRs](adr/README.md)

Dieses Dokument hält fest, was der erste vertikale Schnitt (Phase 0 Spikes, Phase 1 Prototyp) belegt, was er **nicht** belegt und was als Nächstes folgt. Es ersetzt nicht die Anforderungen.

## 1. Kernrisiken und erste Definition of Done

Aus den M-Anforderungen abgeleitet, nach Risiko geordnet:

| # | Kernrisiko | Betroffene IDs | Nachweis im Schnitt (Definition of Done) |
|---|---|---|---|
| 1 | Export läuft nicht unter `file://` / lädt Ressourcen nach | X-02, Q-01, A-06 | Export im frischen, netzlosen Browserkontext geöffnet; alle Modi bedienbar; keine Anfrage außer `file:`/`data:` |
| 2 | Editor und Export rendern unterschiedlich | X-01, Q-09 | Gemeinsamer Renderer; Vorschau mountet denselben Player; DOM-Gleichheitstest |
| 3 | Fremdinhalte führen Code aus / brechen aus dem HTML aus | Q-05, E-05, E-06, A-07 | Injection-Tests für JSON, Titel, Markdown, URLs, ZIP-Pfade, Bomben, SVG |
| 4 | Kamera-/Navigationszustände werden unauflösbar | B-02..B-06, A-03 | Reine Mathematik mit Umkehr-/Anker-Tests; Zustandsautomat für geführt/frei; lineare Alternative |
| 5 | Corporate Design wird still verändert oder umgangen | CD-04, CD-06, CD-07, Q-10 | Snapshot im Dokument; blockierende Regel verhindert Export; Warnung braucht Bestätigung |
| 6 | Datenverlust durch fehlerhaften Import | P-05, Q-04 | Transaktionaler Import; aktuelles Projekt bleibt bei Fehler unverändert; Roundtrip-Test |
| 7 | Aufwand läuft durch Überarchitektur davon | Q-07 | Pakete nur mit produktivem Code; Abhängigkeitsregeln per ESLint erzwungen |

## 2. Spike-Ergebnisse

| Spike | Ergebnis | ADR |
|---|---|---|
| 1 Gemeinsamer DOM-Renderer in Editor, Scroll, Board | bestätigt | [ADR-003](adr/ADR-003-renderer-und-navigation.md) |
| 2 Kameratransformation, Zoomanker, Pfadzustand | bestätigt | [ADR-010](adr/ADR-010-kamera-und-boardnavigation.md) |
| 3 Standalone-Player unter `file://` | bestätigt (Chromium, Firefox) | [ADR-004](adr/ADR-004-standalone-html-export.md) |
| 4 Tokenauflösung, festes Branding, blockierende Regel | bestätigt | [ADR-005](adr/ADR-005-designpakete-und-policies.md) |
| 5 Sichere Einbettung inkl. Injection-Test | bestätigt | [ADR-004](adr/ADR-004-standalone-html-export.md) |

## 3. Umsetzungsstand der Anforderungen (nur M-Anforderungen)

**Ganz** = Akzeptanzkriterium im Rahmen des Prototyps getestet erfüllt. **Teilweise** = Kern vorhanden, Lücke benannt. **Offen** = nicht umgesetzt.
„Ganz“ bezieht sich nur auf das getestete Mindestkriterium, nicht auf eine Produktfreigabe.

| ID | Stand | Anmerkung |
|---|---|---|
| P-01 | ganz (eingeschränkt) | Dialog „Neue Präsentation“: Titel, Beschreibung, 16:9, Designpaket, Startfolie (Titel/Inhalt); wird gespeichert und wiederhergestellt. Einschränkung: nur 16:9 und nur das Beispielpaket wählbar |
| P-02 | teilweise | Archiv-Roundtrip mit Bild und Logo getestet; Bild-Import per Oberfläche fehlt |
| P-03 | ganz | Autosave in IndexedDB ([ADR-006](adr/ADR-006-persistenz.md)): ein Entwurf als `.hpres`, atomar, entprellt, Wiederherstellen beim Start, sichtbarer Status und Fehler; ein Entwurf pro Browserprofil, keine Projektliste |
| P-04 | ganz | Verlauf (`editor-core/history.ts`, max. 100 Schritte, schnelle gleichartige Änderungen werden zusammengefasst) auf den Commands; Strg+Z/Y, Schaltflächen; Medien werden mit zurückgenommen. Verlauf ist reiner Editorzustand (nicht im Archiv/Player) und endet beim Öffnen/Neuanlegen |
| P-05 | ganz | Import validiert vollständig vor Übernahme; Fehler lassen das Projekt unverändert (Unit + E2E) |
| E-01 | teilweise | Hinzufügen, Titel ändern, Timeline sortieren; Duplizieren/Löschen/freies Sortieren fehlen |
| E-02 | teilweise | Text, Markdown und Bild lassen sich über die Werkzeugleiste einfügen (Commands `AddElement`, `RemoveElement`); Formen fehlen |
| E-03 | teilweise | Elemente per Maus/Touch ziehen und skalieren, per Tastatur (Pfeile, Umschalt+Pfeile) und Zahlenfeldern positionieren; Ausrichten, Raster, Mehrfachauswahl, Ebenenreihenfolge fehlen |
| E-04 | teilweise | Rollen/Tokens wirken identisch in Editor und Export; keine Formatierungsoberfläche |
| E-05 | ganz (Teilsatz) | Markdown-Teilsatz ohne HTML, ohne Tabellen/Bilder; [ADR-007](adr/ADR-007-markdown.md) |
| E-06 | ganz (eingeschränkt) | Bildimport per Dateiauswahl mit Signaturprüfung (SVG/HTML abgelehnt), Alt-Text oder „dekorativ“, Einpassung; Drag-and-drop-Import und Einfügen aus der Zwischenablage fehlen |
| E-07 | **offen** | Beschnitt/Maske fehlen; Einpassung (einpassen/ausfüllen) ist vorhanden |
| E-08 | ganz | Koordinaten nur logisch; Skalierung ausschließlich per Rahmen |
| N-01 | erledigt | Drei Modi im Modell und Player; Modus im Editor wählbar (Präsentations-Panel), Wechsel erhält alle Szenen (ADR-012) |
| N-02 | teilweise | Vor/Zurück, Positionsanzeige, Hinweis am Anfang/Ende getestet; Vollbild implementiert, nicht automatisiert getestet |
| N-03 | ganz | Folien → Scroll → Board → Schlussfolie in einer Datei |
| N-04 | ganz | Scrollposition und Boardkamera werden je Sitzung wiederhergestellt |
| N-05 | ganz | Diskrete Wechsel; reduzierte Bewegung ohne Kamerafahrt |
| S-01..S-03 | ganz | Natives Scrollen, „Weiter“ relativ zur Position, kein Snapping |
| S-04 | ganz | Vier Stationen mit Label/Datum, Anlegen/Umsortieren/Entfernen, explizite Reihenfolge |
| S-05 | teilweise | 390-px-Viewport getestet; Browser-Textzoom nicht |
| B-01 | teilweise | Platzierung per Zahlenfeld; Verschieben per Ziehen im Boardeditor fehlt |
| B-02, B-03 | ganz | Pan/Zoom ändert nur die Kamera; Übersicht aus jedem Zoom; Zoomgrenzen 0,05–20 |
| B-04 | teilweise | Pfad aus drei Fokuspunkten; „Kamera speichern“ aus aktueller Ansicht und Umsortieren im Editor fehlen |
| B-05 | ganz | „Zum Pfad“ kehrt zum zuletzt erreichten Punkt zurück |
| B-06 | teilweise | Tastatur komplett getestet; Touch: Tippen getestet, Pinch/Zwei-Finger-Pan nur implementiert |
| B-07 | ganz | Zahlenfelder für Platzierung und Fokuspunkte (Undo/Redo über P-04) |
| CD-01 | teilweise | Deklaratives Format und Validierung; Paketdatei `.hdesign` import-/exportierbar, Bibliothek nur je Sitzung, Upgrade-Vorschau fehlt ([ADR-013](adr/ADR-013-designpaket-archiv-und-bibliothek.md)). Das Designpaket ist optional: „Ohne Designpaket“ nutzt das eingebaute neutrale Paket als Snapshot |
| CD-02 | ganz | Primärfarbwechsel wirkt auf alle nicht überschriebenen Elemente (Unit) |
| CD-03 | teilweise | Vorlagen Titel und Inhalt mit Platzhaltern; Kapiteltrenner und Timeline-Vorlage fehlen |
| CD-04 | ganz | Pflichtlogo als eigener, nicht löschbarer Layer; Schutzzone erzeugt Regelmeldung |
| CD-05 | **offen** | Nur Token-Whitelist; keine Schrift-/Größen-Policies, keine Sperre lokaler Überschreibungen |
| CD-06 | ganz | Info/Warnung/Fehler; Fehler blockiert Export; Warnung wird bestätigt (E2E) |
| CD-07 | teilweise | Snapshot fixiert im Projekt; kontrolliertes Upgrade fehlt |
| CD-08 | teilweise | Format und Authoring-Anleitung in [design-pack-format.md](design-pack-format.md); vier Beispielpakete, Import/Export; kein grafischer Editor (CD-11) |
| CD-09 | teilweise | Modus-Abdeckung je Vorlage wird geprüft; Boardrahmen-Marken fehlen |
| CD-10 | teilweise | `rightsNote`/`exportAllowed` geprüft; Schriften nicht eingebettet, daher nicht behandelt |
| X-01 | ganz | Vorschau = Export-Player über identische Datenfunktion; visuelle Regression siehe Q-09 |
| X-02 | ganz | Chromium und Firefox, `file://`, offline (Schriften: nur Systemschrift) |
| X-03 | teilweise | Fehlende/beschädigte Medien und Regelverstöße blockieren konkret; Größenangabe erst nach dem Export |
| X-04 | teilweise | Vollbild per Nutzeraktion mit Fallbackmeldung; nicht automatisiert getestet |
| X-05 | teilweise | Keine Startanfragen; externe Links nicht eigens gekennzeichnet |
| X-06 | ganz | Keine Beschreibung, Policies, Rechtehinweise oder Editorcode im HTML |
| Q-01 | ganz | Chromium 161 und Firefox 162 getestet |
| Q-02 | teilweise | WebKit/Safari, iOS, Android nicht geprüft |
| Q-03, A-10 | **offen** | Kein Referenzprojekt, keine Messung |
| Q-04..Q-06 | teilweise | Siehe Tests; Migrationen existieren nur als Mechanismus; Netztest des Editors fehlt |
| Q-07 | ganz | strict TS, Paketgrenzen per ESLint, CI-Konfiguration |
| Q-08 | teilweise | Tastatur, Fokus, reduzierte Bewegung, lineare Boardansicht; keine Screenreader-/Kontrastprüfung |
| Q-09 | teilweise | DOM-Gleichheit getestet; keine visuellen Regressionstests |
| Q-10 | teilweise | Snapshot und Exportregeln; Upgrade-Prozess fehlt |
| A-01..A-10 | siehe oben | A-02, A-03 (ohne Touch-Gesten), A-05, A-06, A-07 (ohne überdimensionale Datei im Browser), A-09 abgedeckt; A-01, A-04 (nur Roundtrip im selben Browser), A-08, A-10 offen/teilweise |

## 4. Priorisierter Plan der nächsten Schritte

1. ~~Autosave und Undo/Redo~~ (P-03, P-04, Q-04): umgesetzt, siehe [ADR-006](adr/ADR-006-persistenz.md). Offen: mehrere Entwürfe/Projektliste, Messung für das Referenzprojekt (Q-03).
2. **Elementbearbeitung** (E-02, E-03, E-07, E-06): Elemente einfügen, per Zeiger und Tastatur bewegen/skalieren, Bildimport mit Alt-Text. Bibliotheksentscheidung Drag/Resize nach Spike.
3. **Boardeditor** (B-01, B-04): Szenen ziehen, Kamera aus aktueller Ansicht als Fokuspunkt speichern, Pfad umsortieren.
4. **Designpaket-Lebenszyklus** (CD-01, CD-05, CD-07, CD-08, A-08): dauerhafte Bibliothek, Upgrade-Vorschau mit Konflikten, `allowedFonts`/Überschreibungssperren, Schrifteinbettung (CD-10).
5. **Abnahme-Härtung** (Q-02, Q-03, Q-08, Q-09): WebKit/mobile Geräte, Referenzprojekt und Messung, visuelle Regression, Kontrast/Screenreader.
6. Weitere Szenenformate und Paketauswahl für P-01, Vollbild-Test (X-04).
7. Werkzeugleiste ausbauen (Abstimmung mit dem Projektverantwortlichen offen).

## 5. Offene Entscheidungen für den Projektverantwortlichen

- **Reveal.js:** entschieden – nicht einsetzen ([ADR-003](adr/ADR-003-renderer-und-navigation.md)).
- **Abschnittswechsel:** entfallen – eine Navigation je Präsentation ([ADR-012](adr/ADR-012-navigation-statt-abschnitten.md), ersetzt Teile von ADR-011).
- **Schriften im Export:** Das Beispielpaket nutzt nur `system-ui`. Schriftlizenzen für echte Corporate Designs (CD-10) werden später geklärt; bleibt offen.
- **Referenzgerät und Messmethode** (arc42 §11.1 Nr. 1) sind weiter offen; erst für Q-03 nötig.
