# ADR-010: Kameramathematik und Boardnavigation

**Status:** Akzeptiert · **Anforderungen:** B-02..B-06, B-07, A-03 · **arc42:** §8.3

## Kontext (Spike 2)
Pan/Zoom und geführter Pfad müssen mathematisch testbar sein und dürfen nie zu einem unauflösbaren Zustand führen.

## Entscheidung
- Kamera `(cx, cy, z)` in Weltkoordinaten; `baseScale = min(W/sw, H/sh)`, `effectiveScale = baseScale·z`. `worldToScreen`/`screenToWorld` sind exakt invers (Test bis 9 Nachkommastellen). Es werden nie rohe CSS-Translationen gespeichert; erst der Player berechnet `translate/scale` mit Ursprung `0 0`.
- **Zoom zum Zeiger** berechnet den Mittelpunkt aus der inversen Transformation neu; der Weltpunkt unter dem Zeiger bleibt stehen.
- **Grenzen:** Zoom 0,05–20 relativ zum Basisfit; Kameramittelpunkt innerhalb der Inhalts-Bounding-Box plus 2000 Einheiten; Modellgrenze ±1 000 000. Fit-to-content mit Rand 80.
- **Zustand** `{camera, mode: guided|free, pathIndex}` als reine Funktionen: Pan/Zoom → `free`, `pathIndex` bleibt. „Zum Pfad“ führt zum Punkt `pathIndex`. „Weiter“ aus `free` geht zu `pathIndex+1`, „Zurück“ aus `free` zunächst zu `pathIndex`. Der Pfad folgt der gespeicherten ID-Liste, nie den Koordinaten.
- Die Kamera ist Laufzeitzustand; sie ändert das Dokument nicht (Einfrieren der Playerdaten, getestet).
- Pointer Events mit Capture erst ab 4 px Bewegung; zwei Zeiger = Pinch; Mausrad zoomt innerhalb der Boardfläche (`touch-action: none`).
- Animation per CSS-Transition nur bei geführten Wechseln und nur ohne reduzierte Bewegung.

## Folgen / offen
Pinch und Zwei-Finger-Pan sind implementiert, aber nicht mit echten Touchgeräten geprüft. Leistungsmessung (Q-03) steht aus.
