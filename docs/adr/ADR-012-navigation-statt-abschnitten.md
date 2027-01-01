# ADR-012: Eine Navigation pro Präsentation statt Abschnitten

**Status:** Akzeptiert (Entscheidung des Projektverantwortlichen) · **Anforderungen:** N-01, N-03, N-04, A-02, E-01, CD-07, Q-10 · **arc42:** §5, §6 · **ersetzt Teile von:** ADR-002, ADR-003, ADR-011

## Kontext
Das Modell kannte mehrere „Abschnitte“ mit je eigenem Navigationsmodus. Für die Autorenoberfläche sollten Hintergrund, Größe und Designpaket „des Abschnitts“ einstellbar sein. Designpaket (ein fixierter Snapshot, CD-07/Q-10) und Szenenformat gelten aber je Präsentation, und Szenen sind wiederverwendbar. Der Projektverantwortliche entschied: Es gibt nur **einen** Abschnitt mit beliebig vielen Szenen; der Abschnitt ist damit faktisch die Präsentation, und der Begriff „Abschnitt“ ist irreführend.

## Optionen
1. Eigenes Designpaket/eigene Größe je Abschnitt: widerspricht dem einen Design-Snapshot und der Wiederverwendbarkeit von Szenen.
2. Mehrere Abschnitte behalten, Eigenschaften nur global: künstliches Abschnitts-Panel, doppelter Titel.
3. **Abschnitt auflösen:** Die Präsentation trägt ihre **Navigation** (Modus plus Szenenreihenfolge, Timeline bzw. Boardpfad) direkt.
4. Neuer Zusatzbegriff („Show“): zweites Wort für fast dasselbe.

## Entscheidung
Option 3. `PresentationDocument` hat statt `sections` genau ein Feld `navigation: Navigation` (diskriminierte Union `slides` | `scroll` | `board`, vormals `SlidesSection` usw.) sowie optional `background` (Standard-Hintergrund, Farb-Token, für Szenen ohne eigenen Hintergrund). Titel, Größe und Designpaket gehören der Präsentation; der Abschnittstitel entfällt. `SectionMode` heißt `NavigationMode`.

- **Commands:** `SetNavigationMode`, `SetPresentationTitle`, `SetPresentationBackground`, `SetPresentationSize`, `ChangeDesignPack`, `SetSceneBackground`; `AddScene` und die Timeline-/Boardcommands tragen keine Abschnitts-ID mehr.
- **Moduswechsel** erhält alle Szenen in Reihenfolge; Board-Platzierungen/Fokuspunkte bzw. Timeline-Stationen werden neu angelegt (Board: Reihe im Abstand Szenenbreite + 200, ein Fokuspunkt je Szene).
- **Designpaketwechsel** ist eine ausdrückliche Aktion (kein stilles Upgrade): Der Snapshot wird ersetzt; ungültige Vorlagenreferenzen, Hintergründe und Farb-Tokens werden entfernt, unbekannte Textrollen auf `body` gesetzt. Szeneninhalte bleiben. Verweist ein Element auf ein Asset des alten Pakets, lehnt die Validierung den Wechsel ab.
- **Player:** Eine Navigation, keine Abschnittsnavigation, keine Abschnittsgrenzen und keine Tasten `[`/`]` mehr. Am Anfang/Ende zeigt der Player nur den Hinweis „Ende/Anfang der Präsentation“ (ersetzt den zweistufigen Abschnittswechsel aus ADR-011).
- **Editor:** Links die Präsentation (Wurzel) mit ihrer Szenenliste; Wahl der Wurzel zeigt rechts die Präsentations-Eigenschaften, Wahl einer Szene deren Eigenschaften.

## Folgen
- Das Archivformat ändert sich (`navigation`/`background` statt `sections`); alte Archive mit `sections` werden abgelehnt (`model.unknownKey`). Schema bleibt 1, da vor dem ersten Release keine Migration nötig ist.
- Gemischte Abläufe (Folien → Scroll → Board → Folie) entfallen im MVP; N-03/N-04 sind auf K herabgestuft. Das ist eine bewusste Produktentscheidung und kann in einem späteren ADR zurückgenommen werden.
- `createSampleProject(mode)` liefert je Modus ein passendes Beispiel.
- Offen: Ein Layout-Wechsel einer bestehenden Szene (Vorlage austauschen) ist nicht umgesetzt, da er Elemente überschreiben könnte.
- Ältere Dokumente (arc42, ADR-002/003/011, Implementierungsplan) sprechen noch von „Abschnitten“; sie sind sinngemäß als „Navigation der Präsentation“ zu lesen und werden bei der nächsten inhaltlichen Überarbeitung angeglichen.
