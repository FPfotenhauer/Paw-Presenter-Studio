# ADR-007: Markdown-Teilsatz

**Status:** Vorläufig · **Anforderungen:** E-05, Q-05, A-07 · **arc42:** §4.3, §8.6

## Entscheidung
Ein eigener, kleiner Parser (`parseMarkdown`) liefert einen Syntaxbaum; der Renderer baut daraus DOM nur über `createElement` und Textknoten. Unterstützt: Überschriften `#`–`###`, Absätze, ungeordnete/geordnete Listen, Codeblöcke, `**fett**`, `*kursiv*`, `` `code` ``, `[Text](URL)`.
- Rohes HTML wird nie interpretiert, sondern als Text angezeigt.
- URLs: Allowlist `https:`, `http:`, `mailto:` und `#anker`; Steuerzeichen und alles andere werden verworfen, übrig bleibt nur der Linktext. Externe Links erhalten `rel="noopener noreferrer"` und `target="_blank"`.
- Verschachtelungstiefe ist begrenzt (4); Pathologie-Eingaben werden getestet.

## Begründung und Grenzen
Keine zusätzliche Abhängigkeit und volle Kontrolle über die sichere Ausgabe. **Ein praktischer Vergleich mit markdown-it, marked oder micromark wurde in dieser Sitzung nicht durchgeführt;** die Wahl ist daher vorläufig. Nicht unterstützt: Tabellen, Bilder, verschachtelte Listen, Zitate. Sobald diese gebraucht werden, ist ein Bibliotheksvergleich (Lizenz, Bundlegröße, deaktiviertes HTML, Sanitisierung) nachzuholen.
