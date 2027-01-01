# ADR-003: Gemeinsamer DOM-Renderer und eigene Navigationsstrategien

**Status:** Akzeptiert · **Anforderungen:** X-01, Q-09, N-01..N-05, S-01..S-03, B-02, Q-08 · **arc42:** §4.2, §5.2, §8.2

## Kontext (Spike 1)
Dieselbe Szene muss im Editor, im Folien-, Scroll- und Boardabschnitt gleich aussehen. Reveal.js wurde als möglicher Folienadapter genannt.

## Entscheidung
- Ein Szenenrenderer (`@pps/renderer`) erzeugt ausschließlich über `createElement`/Textknoten ein DOM in logischer Größe (1920×1080). Ein Rahmen skaliert per CSS-Transform; es werden keine Pixelwerte gespeichert. Feste Markenelemente liegen in einem eigenen Layer über dem Inhalt.
- Der Player implementiert drei Strategien hinter einem kleinen Vertrag (`NavigationController`: `mount/next/previous/handle/snapshot/dispose`), koordiniert von einer Hülle mit Abschnittsnavigation und temporärem Zustand je Abschnitt.
- Folien, Scroll (nativer `overflow-y`-Container, kein Snapping) und Board (transformierter Weltcontainer) teilen den Szenenrenderer.
- **Reveal.js wird nicht verwendet.** Es gäbe keinen Mehrwert: Folienwechsel ohne Übergänge sind wenige Zeilen, und eine zweite Eingabeschicht würde Scroll-/Boardsteuerung kollidieren lassen.

## Nachweis
Unit-Test: Die im Player gemountete Referenzszene ist DOM-identisch mit direktem `renderScene` (Rahmen-Transform ausgenommen). E2E: Editor und Export zeigen dieselbe Szene; Scroll und Board funktionieren im Export.

## Folgen / offen
- Das Board rendert zunächst alle Szenen im DOM; Virtualisierung ist für Q-03 zu prüfen.
- Visuelle Regressionstests (Q-09) fehlen.
