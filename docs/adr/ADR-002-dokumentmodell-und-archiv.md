# ADR-002: Dokumentmodell, Validierung und Projektarchiv

**Status:** Akzeptiert (mit Abweichung vom Entwurf) · **Anforderungen:** P-02, P-05, Q-04, Q-05, E-08, A-04, A-07 · **arc42:** §8.1, §8.5, §8.6

## Kontext
Das Format muss framework-unabhängig, versioniert und gegen unvertrauenswürdige Eingaben abgesichert sein.

## Entscheidung
- **Modell:** diskriminierte Unions (`Navigation` nach `mode`, `SceneElement` nach `type`), `schemaVersion: 1`, stabile IDs (`^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`), Koordinaten nur logisch. Lesereihenfolge (`readingOrder`) ist eine Permutation der Elemente und getrennt von `zIndex`.
- **Validierung:** handgeschriebene Laufzeitvalidierung im Paket `model` ohne Schema-Bibliothek (keine Abhängigkeit, volle Kontrolle). Sie lehnt **unbekannte Schlüssel** ab, prüft endliche Zahlen in Grenzen (`LIMITS`), Duplikat-IDs und alle Referenzen (Szenen, Layouts, Tokens, Assets, Pfad, Stationen). Ergebnis sind Diagnosen mit stabilem Code, JSON-Pfad, Szenen-/Regel-ID.
- **Migration:** schrittweise Mechanismus (`MIGRATIONS`); aktuell nur Version 1. Neuere Versionen werden abgelehnt.
- **Archiv `.hpres`:** ZIP mit `manifest.json` (`format: "pps-project"`, `formatVersion: 1`, `document`) und `assets/<id>.<ext>`. Bibliothek **fflate 0.8.4** (MIT, keine Abhängigkeiten). Beim Laden: Pfad-Allowlist, Duplikate, Eintragslimit, Größe je Eintrag und gesamt aus den Headern **vor** dem Entpacken, danach Signatur-, Größen- und SHA-256-Prüfung gegen die Descriptoren, keine überzähligen Assets.
- **Limits (Vorschlag aus arc42 übernommen, getestet):** 100 MiB Archiv, 200 MiB entpackt, 1000 Einträge, 30 MiB je Asset, 500 Szenen, 200 Elemente je Szene, 100 000 Zeichen je Text.
- **Atomarer Import:** `loadProject` liefert ein Ergebnis; der Editor ersetzt das aktuelle Projekt nur bei Erfolg.

## Abweichungen von arc42
- Der Design-Snapshot liegt **im** Dokument (`designSnapshot.pack`), nicht als separates `design/manifest.json`. Grund: ein einzelnes, atomar validiertes Manifest. Die Trennung kann später ohne Formatbruch über `formatVersion` ergänzt werden.
- Ein separates Paket `assets` wurde nicht angelegt; Signaturprüfung, Hashing und Descriptoren sind klein und leben in `model`.

## Folgen / offen
- fflate liest über Header deklarierte Größen. Eine gefälschte kleinere Größe führt zu abgeschnittenen Daten, die der SHA-256-Vergleich erkennt; eine größere Angabe wird vom Limit begrenzt (Bombentest vorhanden). Ein Streaming-Entpacker mit hartem Abbruch wurde nicht evaluiert.
- Die Zahlenlimits sind Vorschläge und nicht anhand realer Projekte kalibriert.
