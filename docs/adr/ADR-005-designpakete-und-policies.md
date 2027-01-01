# ADR-005: Designpakete, Snapshot und deklarative Policies

**Status:** Vorläufig · **Anforderungen:** CD-02..CD-10, Q-10, A-01, A-05 · **arc42:** §8.4

## Kontext (Spike 4)
Corporate Design braucht reproduzierbare Darstellung, prüfbare Regeln und keine stillen Änderungen.

## Entscheidung
- Das Dokument enthält den vollständigen **Snapshot** des Pakets (`designSnapshot.pack`). Renderer und Prüfung lesen nur diesen Snapshot, nie eine globale Bibliothek.
- **Auflösung** (`resolveTextStyle`): Systemvorgaben → Textrolle/Tokens des Snapshots → erlaubte Elementüberschreibung (`colorToken`). Eine Funktion für Editor, Vorschau und Export.
- **Tokenwerte werden strikt validiert** (`#RRGGBB`, Schriftname `[A-Za-z0-9 ,._-]`, Zahlen 0–10 000), damit Pakete kein CSS einschleusen können. Freier CSS-Text ist ausgeschlossen.
- **Feste Elemente** der Vorlage werden als eigener Layer gerendert und sind nicht Teil der löschbaren Elemente.
- **Policies im Prototyp:** `requiredFixedElement` (jede verwendete Szene muss über ihr Layout das Element liefern) und `protectedZone` (Elementrechteck überlappt Schutzzone), jeweils `info|warning|error`. Eingebaut: Modusabdeckung je Vorlage (CD-09) und Asset-Rechte (`exportAllowed`, fehlender `rightsNote`).
- Fehler blockieren den Export; Warnungen werden in der Oberfläche bestätigt. Diagnosen tragen Code, Pfad, Szenen- und Regel-ID.

## Nachweis
Unit- und E2E-Tests: Primärfarbwechsel, Fallback, fehlendes Logo blockiert, Schutzzone nur Warnung, v2-Paket verändert Projekt mit v1 nicht, nicht exportierbare Ressource blockiert.

## Folgen / offen
- Nicht umgesetzt: `allowedFonts`, `lockOverride`, Größenregeln (CD-05), Upgrade-Vorschau (CD-07), Rahmenmarken im Board (CD-09), Schrifteinbettung (CD-10).
- Regeln sind Schutz vor Versehen, keine Zugriffskontrolle; die Oberfläche weist darauf hin.
- Das Beispielpaket ist fiktiv; Logo und Testbild wurden selbst erzeugt (`scripts/generate-assets.mjs`).

> Paketimport/-export (`.hdesign`) und mehrere Beispielpakete: siehe [ADR-013](ADR-013-designpaket-archiv-und-bibliothek.md).

## Nachtrag: Designpaket ist optional

Projekte können ohne Corporate-Design-Paket angelegt werden. Statt `designSnapshot` optional zu machen (das würde Textrollen-Referenzen, Auflösung und Export aufweichen), kopiert „Ohne Designpaket“ das eingebaute **neutrale Paket** (`pps-neutral`, `createNeutralDesignPack()` in `@pps/design`) als Snapshot: Textrollen `title`/`heading`/`body`/`caption`, Vorlagen `title`/`content`, keine festen Markenelemente, Policies oder Assets. Das Dokumentmodell bleibt dadurch einheitlich und es gibt weiterhin keine stillen Design-Upgrades. Ein späteres Zuweisen eines echten Pakets zu einem bestehenden Projekt ist ein eigener Upgrade-Schritt (CD-07, offen). Anforderungs-IDs: CD-01, CD-07.

