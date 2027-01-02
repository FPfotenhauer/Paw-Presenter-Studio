# ADR-014: Standardfarbpalette für Formen (freie Farbwerte)

**Status:** Vorläufig · **Anforderungen:** CD-02..CD-07, E-Formen, Q-10 · **arc42:** §8.4

## Kontext
Formfüllung und -kontur verwiesen ausschließlich auf Farb-Token des Designpakets. Üblich ist in Grafikprogrammen aber eine feste Palette (Schwarz, Weiß, Grautöne, Grundfarben). Schwarz als Standardkontur war mit reinen Token nicht darstellbar, wenn das Paket kein Schwarz enthält.

## Optionen
1. Standardpalette als freie Farbwerte `#RRGGBB` neben den Token (gewählt).
2. Eingebaute Pseudo-Token (`std.black`) mit fester Auflösungstabelle: hält das Modell token-rein, braucht aber eine zweite Namensraum-Konvention.
3. Nur Designfarben: keine Modelländerung, aber kein verlässliches Schwarz/Weiß.

## Entscheidung
- `ShapeElement.fillToken` und `strokeToken` akzeptieren entweder ein `color.*`-Token des Snapshots oder einen Farbwert `#RRGGBB` (`isLiteralColor` in `@pps/model`). Die Feldnamen bleiben zur Kompatibilität bestehender Projekte erhalten.
- Die Palette (`STANDARD_PALETTE`) ist eine feste Editor-Konstante, keine Eigenschaft des Projekts. Die Oberfläche bietet nur diese Werte an; das Modell erlaubt jeden strikt validierten Hex-Wert. Anderes CSS ist ausgeschlossen.
- Literale Farben bleiben bei `ChangeDesignPack` erhalten, da sie vom Paket unabhängig sind (keine stillen Design-Upgrades, aber auch keine Verluste). Design-Token verhalten sich wie bisher.
- Neue Formen: keine Füllung, Kontur `#000000`, Stärke 4; danach gilt der Stil der zuletzt gewählten Form.
- Textfarbe und Hintergründe bleiben tokenbasiert und ändern sich nicht.

## Folgen
- Bestehende Projekte bleiben gültig; ältere Editorversionen weisen Projekte mit Hexwerten in Formen als unbekannte Token ab.
- Designpaket-Policies zur Farbtreue (CD-05) greifen für Standardfarben nicht; das ist bewusst und in der Oberfläche als „Standardfarben“ erkennbar.
- Nachtrag: Zusätzlich gibt es einen freien Farbwähler (natives `<input type="color">`); er erzeugt ebenfalls `#RRGGBB`. Designfarben erscheinen bei Füllung und Kontur nur, wenn ein echtes Designpaket geladen ist (nicht beim neutralen Paket).
- Offen: Farbverwendungsregeln je Paket.
