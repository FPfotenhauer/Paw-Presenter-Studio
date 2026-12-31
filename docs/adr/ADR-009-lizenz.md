# ADR-009: Lizenz des eigenen Codes – BSD-3-Clause

**Status:** Akzeptiert · **Entscheider:** Projektverantwortlicher · **arc42:** §2.2, §11.1 Nr. 8

## Entscheidung
Der Projektverantwortliche hat BSD-3-Clause festgelegt; die Datei `LICENSE` liegt im Repository (Copyright 2026 Frank Pfotenhauer). Alle `package.json` tragen `"license": "BSD-3-Clause"`.

## Folgen
- Offene Entscheidung Nr. 8 aus arc42 §11.1 ist geschlossen.
- Die Lizenz gilt für den eigenen Code. Abhängigkeiten, Schriften, Medien und Designmaterialien werden getrennt geprüft. Das mitgelieferte Testbild und das Platzhalterlogo sind selbst erzeugt (`scripts/generate-assets.mjs`) und dienen nur als neutrale Beispiele.
- Alle verwendeten Abhängigkeiten sind permissiv lizenziert (siehe [abhaengigkeiten.md](../abhaengigkeiten.md)); die BSD-Namensnennungsklausel ist zu beachten, falls Fremdcode mit BSD-3 ausgeliefert wird.
