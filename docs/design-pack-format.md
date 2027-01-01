# Minimaler Aufbau eines Designpakets (Schema-Version 1)

Stand: 31.12.2026 · Status: **vorläufig**, im Prototyp validiert ([ADR-005](adr/ADR-005-designpakete-und-policies.md)). Ein Paket ist reines JSON ohne ausführbaren Code. Ein lauffähiges Beispiel (fiktive „Beispiel-Institution“, ohne reales Logo): [`examples/src/design-pack.ts`](../examples/src/design-pack.ts).

Ein Projekt trägt eine vollständige Kopie des Pakets als `designSnapshot.pack`. Zum Weitergeben und Nachladen gibt es die Paketdatei `.hdesign` (siehe unten, [ADR-013](adr/ADR-013-designpaket-archiv-und-bibliothek.md)).

| Feld | Typ | Bedeutung |
|---|---|---|
| `schemaVersion` | `1` | Strukturversion des Formats (getrennt von `version`) |
| `id`, `name` | Text | Stabile Paket-ID, sichtbarer Name |
| `version` | SemVer | Inhaltliche Fassung, z. B. `1.0.0` |
| `tokens` | Objekt | Semantische Werte. Präfix legt die Art fest: `color.*` = `#RRGGBB`, `font.*` = Schriftname aus `[A-Za-z0-9 ,._-]`, `size.*`/`space.*` = Zahl 0–10 000 |
| `textRoles` | Objekt | Je Rolle: `tag` (`h1`/`h2`/`h3`/`p`), `fontToken`, `sizeToken`, `colorToken`, `weight`, `lineHeight` |
| `assets` | Liste | Medienbeschreibung: `id`, `name`, `mime` (PNG/JPEG/WebP/GIF), `size`, `sha256`, optional `rightsNote`, `exportAllowed` |
| `templates` | Liste | Layoutvorlagen (siehe unten) |
| `policies` | Liste | Deklarative Regeln (siehe unten) |

Unbekannte Felder werden abgelehnt. Referenzen (Tokens, Rollen, Assets, Vorlagen, Zonen, Elemente) werden beim Laden geprüft.

## Vorlage (`templates[]`)

| Feld | Bedeutung |
|---|---|
| `id`, `name` | Kennung und Anzeigename |
| `modes` | Navigationsmodi (`slides`, `scroll`, `board`), für die die Vorlage Pflichtgestaltung definiert (CD-09) |
| `fixedElements` | Feste Markenelemente (`image` mit `assetId` und `alt`, oder `text`); werden als eigener, nicht löschbarer Layer gerendert |
| `slots` | Platzhalter, aus denen neue Szenen Elemente erhalten: `type` (`text`/`markdown`), `textRole`, `rect`, `placeholder` |
| `clearZones` | Schutzbereiche in logischen Koordinaten |

Alle Rechtecke sind `{x, y, width, height}` in logischen Szeneneinheiten (Standard 1920 × 1080).

## Regeln (`policies[]`)

| `type` | Felder | Wirkung |
|---|---|---|
| `requiredFixedElement` | `elementId`, `severity` | Jede verwendete Szene muss über ihr `layoutRef` eine Vorlage mit diesem festen Element haben. Fehlt es, entsteht eine Diagnose (`design.requiredElementMissing`) |
| `protectedZone` | `zoneId`, `templateIds`, `severity` | Ein Inhaltselement, das die Zone überlappt, erzeugt `design.protectedZoneViolated` |

`severity` ist `info`, `warning` oder `error`. Fehler blockieren den HTML-Export; Warnungen müssen bestätigt werden. Zusätzlich prüft das System ohne Regel: Modusabdeckung der Vorlage (`design.templateModeUnsupported`), `exportAllowed: false` (`asset.notExportable`) und fehlenden `rightsNote` bei Designassets (`asset.rightsMissing`, Warnung).

**Wichtig:** Regeln und Sperren schützen vor versehentlicher Abweichung. Wer Datei oder Archiv direkt bearbeitet, kann sie umgehen (CD-13 betrifft späteres Vertrauensmodell).

## Auflösung

`System-Defaults → Token/Textrolle des Snapshots → erlaubte Elementüberschreibung (colorToken)`. Ein Elementstil enthält nur `textRole` und optional `colorToken`; freie CSS-Werte gibt es nicht.

## Paketdatei `.hdesign` (Import/Export)

Eine `.hdesign`-Datei ist ein ZIP-Archiv (wie `.hpres`, gleiche Sicherheitsregeln):

```
manifest.json            { "format": "pps-design-pack", "formatVersion": 1, "pack": { …Paket wie oben… } }
assets/<id>.png|jpg|webp|gif   je ein Eintrag pro Asset aus pack.assets
```

- Erlaubt sind nur diese Einträge. Jedes Asset muss vorhanden sein, Größe, Dateityp (Signatur) und `sha256` müssen zur Beschreibung passen; nicht referenzierte Einträge, Pfadtricks, doppelte Einträge und Überschreitungen der Größenlimits lehnen den Import ab. Das Paket wird vollständig validiert (strenge Tokenwerte, keine unbekannten Felder). Erst danach wird es übernommen.
- **Import:** Im Dialog „Neue Präsentation“ oder im Panel „Präsentation“ über „Designpaket importieren …“. Importierte Pakete stehen für die Sitzung in der Bibliothek; ein Paket mit gleicher ID und Version ersetzt das vorhandene. Ein Projekt übernimmt ein Paket nur als Kopie (Snapshot) und wechselt nie still.
- **Export:** „Ausgewähltes Paket exportieren“ (aus der Bibliothek) oder „Design des Projekts exportieren“ (Snapshot des geöffneten Projekts samt Medien).

### Eigenes Paket für Firma oder Institution erstellen (deklarativ, CD-08)

1. Ein mitgeliefertes Paket exportieren, das dem Ziel am nächsten kommt (z. B. „Kanzlei Lindgrün“ für feste Logozone und Fußzeilentext).
2. Die Datei entpacken (`unzip paket.hdesign -d paket`), `manifest.json` anpassen: neue `id`, `name`, `version`; Farben/Schriften unter `tokens`; Vorlagen, Schutzzonen und Regeln unter `templates`/`policies`.
3. Eigene Logos als PNG/JPEG/WebP/GIF nach `assets/<id>.<ext>` legen und in `pack.assets` beschreiben (`id`, `name`, `mime`, `size` in Bytes, `sha256` als Hex; `rightsNote` mit Herkunft/Rechten ausfüllen). `sha256` erzeugen z. B. mit `sha256sum logo.png`.
4. Neu packen (`cd paket && zip -X -r ../meine-firma.hdesign manifest.json assets`) und importieren. Bei Fehlern nennt die Meldung Ursache und Fundstelle.

Hinweise: Schriften werden nur **über den Namen** angesprochen (Systemschriften, z. B. `Georgia, Times New Roman, serif`); eingebettete Schriftdateien gibt es noch nicht, eine nicht installierte Firmenschrift fällt auf die folgenden Familien zurück. Logos und Schriften fremder Rechteinhaber nur mit entsprechender Erlaubnis verwenden; das Programm trifft keine Lizenzannahme (CD-10). Ein grafischer Paketeditor ist nicht Teil des MVP (CD-11).

### Mitgelieferte Beispielpakete (alle fiktiv)

| ID | Name | Besonderheiten |
|---|---|---|
| `institution-example` | Beispiel-Institution | Logo oben rechts, Pflichtlogo blockiert den Export |
| `schule-am-park` | Schule Am Park | warme Fläche, Logo unten links, Kapiteltrenner; Verstöße nur Warnungen |
| `kanzlei-lindgruen` | Kanzlei Lindgrün | Serifenschrift, Logo oben links, fester Fußzeilentext, alle Verstöße blockieren |
| `studio-nacht` | Studio Nacht | dunkle Szenenfläche mit hellem Text |

Der Kontrast zwischen Text- und Flächenfarben ist je Paket per Test gesichert (WCAG AA).

## Noch nicht Teil des Formats

`allowedFonts`, `lockOverride`, Größen-/Abstandsregeln, Fonts als Assets, Rahmenmarken für Board, Upgrade-Migrationshinweise und Vorschau (CD-07), dauerhafte Paketbibliothek (IndexedDB, ADR-006).
