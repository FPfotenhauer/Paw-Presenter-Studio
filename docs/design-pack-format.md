# Minimaler Aufbau eines Designpakets (Schema-Version 1)

Stand: 31.12.2026 · Status: **vorläufig**, im Prototyp validiert ([ADR-005](adr/ADR-005-designpakete-und-policies.md)). Ein Paket ist reines JSON ohne ausführbaren Code. Ein lauffähiges Beispiel (fiktive „Beispiel-Institution“, ohne reales Logo): [`examples/src/design-pack.ts`](../examples/src/design-pack.ts).

Ein Projekt trägt eine vollständige Kopie des Pakets als `designSnapshot.pack`. Es gibt noch keine Paketdatei (`.hdesign`) und keinen Import-/Exportdialog (CD-01 offen).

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

## Noch nicht Teil des Formats

`allowedFonts`, `lockOverride`, Größen-/Abstandsregeln, Fonts als Assets, Rahmenmarken für Board, Upgrade-Migrationshinweise.
