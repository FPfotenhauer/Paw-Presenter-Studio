# ADR-015: Generierte Hintergrundbilder (deklarativ)

**Status:** Vorläufig · **Anforderungen:** CD-02, CD-07, Q-01, Q-05, E-Hintergrund · **arc42:** §8.4

## Kontext
Szenen, die Scroll-Seite und das Board sollen dezente, zum Designpaket passende Hintergründe erhalten, die auch Zeitleisten unterstützen. Fremdbilder oder KI-Generierung scheiden aus (kein Backend, kein Netzwerk, Offline-Export).

## Optionen
1. Generiertes Rasterbild als Projektasset: groß, nicht nachträglich änderbar, braucht Raster-Erzeugung im Editor.
2. Generiertes SVG als Asset: im Modell sind nur Rasterassets erlaubt (Signaturprüfung); SVG wäre ein neues Sicherheitsrisiko.
3. **Deklarative Beschreibung** (`Backdrop`: Muster, Farbe, Deckkraft, Größe, Ausrichtung), die der Renderer als CSS erzeugt (gewählt).

## Entscheidung
- `Backdrop` hängt an `Scene.backdrop`, `PresentationDocument.backdrop` (Standard für Szenen ohne eigenes) sowie `ScrollNavigation.backdrop` und `BoardNavigation.backdrop` (Fläche hinter den Szenen). Die Felder sind optional; `schemaVersion` bleibt 1. Ältere Editorversionen lehnen Dokumente mit diesen Feldern als unbekannt ab.
- Muster: Punkte, Raster, Linien, Wellen, Verlauf, Zeitleiste (Achse mit Teilstrichen, waagerecht oder senkrecht).
- Farbe: `color.*`-Token des Snapshots oder `#RRGGBB` (wie in ADR-014). Bei `ChangeDesignPack` behalten unbekannte Token ihren bisherigen Farbwert, damit das Aussehen nicht still kippt.
- `backdropCss` (`@pps/design`) baut kachelbare SVG-Data-URLs ausschließlich aus geklemmten Zahlen und geprüften Hexfarben; kein freier Text gelangt ins CSS/SVG. Die Funktion ist DOM-frei, deterministisch und unit-getestet. Editor, Player und Export nutzen dieselbe Funktion; die CSP (`img-src data:`) bleibt unverändert.
- Scroll: CSS-Hintergrund der Scroll-Fläche (`background-attachment: local`). Board: eigene Ebene in Weltkoordinaten (±50 000 Einheiten) im Welt-Container, schwenkt und zoomt mit der Kamera.
- Bedienung: Werkzeug „Hintergrund“ in der Gruppe „Bild“ mit Ziel (Szene / alle Szenen / Scroll-Seite bzw. Board-Fläche), Muster mit Vorschau, Farbe, Stärke, Größe, Ausrichtung.

## Folgen
- Scroll- und Board-Hintergründe sind nur in der Vorschau/im Export sichtbar, nicht in der Szenenansicht des Editors.
- Die Boardfläche ist auf ±50 000 Einheiten gedeckt; weiter außen liegende Bereiche bleiben leer.
- Offen: Lineare Board-Alternative, Verlauf über mehrere Farben, Muster je Designpaket als Vorgabe.
