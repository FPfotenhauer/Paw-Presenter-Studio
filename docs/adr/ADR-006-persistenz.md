# ADR-006: Lokale Persistenz (IndexedDB)

**Status:** Offen · **Anforderungen:** P-03, Q-04 · **arc42:** §6.5, §8.7

## Kontext
P-03 (M) verlangt Autosave mit sichtbarem Status und Fehlern. Der erste Schnitt sollte bewusst kein ausgereiftes Autosave enthalten.

## Entscheidung
**Zurückgestellt.** Es gibt keinen Autosave und keinen IndexedDB-Zugriff. Die Oberfläche weist dauerhaft darauf hin, dass „Projekt speichern“ (`.hpres`) der einzige Sicherungsweg ist. Das portable Archiv ist als Wiederherstellungsweg bereits belegt.

## Zu entscheiden bei Umsetzung
Direkter IndexedDB-Zugriff oder dünner Wrapper (Abhängigkeit prüfen); Transaktionsgrenzen für Dokument + Assets; Quota-Fehler; Bereinigung unreferenzierter Assets nach Prüfung gegen History/Autosave.
