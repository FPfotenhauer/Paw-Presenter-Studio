# AGENTS.md – Entwicklungsregeln

Dieses Repository dient der Entwicklung von Paw-Presenter-Studio. Lies vor jeder fachlich oder architektonisch relevanten Änderung:

- [Produktanforderungen](docs/anforderungen.md)
- [arc42-Architektur](docs/arc42/arc42.md)
- vorhandene Entscheidungen in `docs/adr/`, sobald dieses Verzeichnis angelegt wurde

Anforderungen sind anhand ihrer IDs referenzierbar. Der Architekturentwurf enthält Vorschläge, keine bereits validierten technischen Tatsachen. Dokumentiere begründete Abweichungen und kläre echte Zielkonflikte mit dem Projektverantwortlichen.

## Nicht verhandelbare Produktgrenzen

1. Browserbasierter Hybrid-Editor mit grafischer Bearbeitung und Markdown.
2. Eigenständiges HTML mit allen benötigten lokalen Ressourcen; lokal per `file://` ohne Netzwerk abspielbar.
3. Folien, natives vertikales Scrollen und räumliches Board sind gleichwertige Navigationsstrategien innerhalb eines Projekts. Board unterstützt freie Kamera und geordnete Fokuspunkte.
4. Eine Timeline ist strukturierter Inhalt bzw. Vorlage für Scroll/Board, keine zweite unabhängige Präsentationsanwendung.
5. Versionierte Corporate-Design-Pakete, Design-Snapshots, wiederverwendbare Vorlagen und deklarative Regeln. Keine stillen Design-Upgrades.
6. Kein Backend, keine Telemetrie, keine externe API und keine CDN-Abhängigkeit für lokale Inhalte im MVP.
7. Keine Ausführung beliebigen Autorencodes oder unkontrolliertem HTML/Markdown. Keine eigenmächtige Lizenzfestlegung.

## Architektur und Code

- Vue 3 + TypeScript strict + Vite; nutze einzelne wiederverwendbare Vue-Single-File-Komponenten.
- npm Workspaces für klar abgegrenzte Pakete. Keine leeren Architekturpakete nur um der Struktur willen befüllen.
- Datenmodell, Kamera-/Geometrielogik und Policies sind UI-/DOM-unabhängig testbar.
- Player importiert keine Editor-UI, History oder IndexedDB-Logik. Editor und Player teilen die Renderer.
- Dokumentänderungen über typisierte Commands; UI-/Playerzustand getrennt halten.
- Koordinaten in logischen Welteinheiten; Bildschirmtransformationen nicht als Inhalt speichern.
- Typen als diskriminierte Unions, keine pauschalen `any`, kein Umgehen von TS-Fehlern durch unkommentierte Type Assertions.
- Nutzertexte über stabile Meldungsschlüssel; erste Sprache Deutsch, Codebezeichner Englisch.
- Keine unnötigen Abhängigkeiten. Eignung, konkrete Version, Lizenz und Offline-Bundlefähigkeit eines neuen Pakets begründen.
- Kritische Architekturänderungen als ADR unter `docs/adr/` dokumentieren (Status, Kontext, Optionen, Entscheidung, Folgen, Anforderungs-IDs).

## Sicherheit und Tests

- Externe Dateien als unvertrauenswürdig behandeln; Laufzeitvalidierung, Referenzprüfung, Archivlimits und migrationssichere Importe.
- Text über sichere Textknoten, Markdown strikt sanitisiert; URLs erlaubnisbasiert prüfen; Daten sicher in HTML serialisieren. Keine unsicheren DOM-Sinks für unvalidierte Projektdaten.
- Keine Secrets oder private Entwürfe im exportierten HTML.
- Barrierearme Steuerung: Tastatur und Touch, sichtbarer Fokus, reduzierte Bewegung, alternative Lesereihenfolge fürs Board.
- Neue Features mit Unit-/Integrationstests und bei Benutzerabläufen mit Playwright absichern.
- Offlineszenario tatsächlich unter `file://` testen, nicht nur auf dev server oder mit bereits gefülltem Cache.
- Vor Abschluss: tatsächlich verfügbare Checks ausführen, geplante Commands z. B. `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. Falls ein Check nicht ausgeführt werden konnte, Grund und Auswirkung berichten.
- Keine behaupteten Testergebnisse ohne tatsächlichen Nachweis.

## Arbeitsweise

- Prüfe den Repository-Istzustand; überschreibe keine Nutzeränderungen oder bestehende Implementierung ungefragt.
- Arbeite in kleinen vertikalen, lauffähigen Schritten. Plane zuerst, liefere anschließend Code, Tests, kurze Doku und nachvollziehbare Ergebnisse.
- Informiere den Projektverantwortlichen bei erheblichen Zielkonflikten oder unerwarteten Einschränkungen. Halte Annahmen offen und nachvollziehbar.
- Halte README und fachliche Dokumentation aktuell, ohne Anforderungen stillschweigend abzuschwächen.
- Kein Commit, Push, Release oder externes Deployment ohne explizite Beauftragung.
