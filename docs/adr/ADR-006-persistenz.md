# ADR-006: Lokale Persistenz (IndexedDB, Autosave)

**Status:** Akzeptiert (umgesetzt für den Entwurf; Bibliothek/Vorlagen folgen) · **Anforderungen:** P-03, Q-04, P-05, Q-05, Q-06 · **arc42:** §6.5, §8.7

## Kontext
P-03 (M) verlangt Autosave mit sichtbarem Status und Fehlern: Ein Reload stellt den letzten erfolgreich gesicherten Stand wieder her, ein Speicherfehler wird nicht als Erfolg gemeldet. Q-04 verlangt Fehler ohne Verlust des zuletzt erfolgreichen Autosaves. Entwurfsdaten sind wie jede Datei unvertrauenswürdig (Q-05).

## Optionen
1. **Wrapper-Bibliothek** (z. B. `idb`, `localForage`): bequemer, aber eine weitere Abhängigkeit mit Lizenz-/Bundleprüfung für wenige Aufrufe.
2. **Direkter IndexedDB-Zugriff** hinter einer kleinen Schnittstelle `DraftStore`.
3. **Dokument und Assets einzeln in Stores** (normalisiert): kleinere Schreibvorgänge, aber mehrere Transaktionen und komplexe Konsistenz.

## Entscheidung
Option 2, mit **einem Eintrag je Entwurf = das serialisierte `.hpres`-Archiv**.
- **Atomar:** Ein `put` in einer Transaktion ersetzt den Entwurf vollständig; der Erfolg gilt erst bei `oncomplete`. Scheitert er (Quota, Sperre), bleibt der vorherige Stand unverändert.
- **Gleiche Prüfungen wie der Export:** Speichern läuft durch `saveProject` (Vollständigkeit, Hash der Medien), Wiederherstellen durch `loadProject` (Limits, Schema, Referenzen, MIME). Es gibt keinen zweiten, schwächeren Ladeweg (P-05, Q-05).
- **Wiederherstellen beim Start:** Ein vorhandener Entwurf wird automatisch geladen; eine Meldung nennt Titel und Uhrzeit. Hat die Person vor der Antwort des Speichers bereits gearbeitet, gewinnt die aktuelle Arbeit.
- **Speichern:** entprellt (1,5 s nach der letzten Änderung), seriell (ein Schreibvorgang zugleich), zusätzlich beim Ausblenden/Schließen der Seite. Änderungen durch Rückgängig/Wiederholen werden ebenso gesichert.
- **Unlesbarer Entwurf** (beschädigt, Schema zu neu): wird gemeldet und unter einem zweiten Schlüssel (`quarantine`) beiseitegelegt statt überschrieben.
- **Sichtbarer Status** in der Werkzeugleiste: „noch nicht lokal gesichert“, „sichert …“, „Entwurf lokal gesichert um hh:mm“, bei Fehlern (Speicher voll, nicht verfügbar, sonstiger Fehler) als Warnung (`role=alert`) mit Hinweis, als Datei zu speichern.
- **Unabhängig von „ungespeichert“:** `.hpres` speichern bleibt der portable Sicherungsweg; der Autosave ist nur der lokale Schutz gegen Browser-Reload/Absturz.
- Der Verlauf (Undo/Redo) wird **nicht** gespeichert; nach dem Wiederherstellen beginnt er neu. Kein Netzwerkzugriff, keine Telemetrie (Q-06).

## Folgen
- Ein Entwurf pro Browserprofil und Ursprung (origin). Mehrere Projekte und eine Projektliste sind späterer Ausbau.
- Jeder Schreibvorgang serialisiert das ganze Archiv (Medien unkomprimiert, `level: 0`). Für das Referenzprojekt (Q-03, ca. 20 MB) ist die Schreibdauer noch zu messen; bei Bedarf Web Worker oder differenzielle Speicherung (Option 3).
- Browser dürfen IndexedDB ohne Vorwarnung löschen (Privatmodus, Speicherdruck). Deshalb meldet die Oberfläche den Status offen und verweist auf die Dateisicherung.
- Designpaket-Bibliothek und Vorlagen (ADR-013) bleiben sitzungsgebunden; ein lokaler Ordner/Speicher dafür ist eine eigene Entscheidung. Bereinigung unreferenzierter Assets ist nicht nötig, da je Speichervorgang das vollständige Archiv ersetzt wird.
- Für die Tests gibt es `createMemoryDraftStore`; der echte IndexedDB-Adapter wird in Playwright (Chromium, Firefox) mit Reload, beschädigtem Eintrag, Quota-Fehler und fehlendem IndexedDB geprüft.
