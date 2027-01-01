> **Teilweise ersetzt durch [ADR-012](ADR-012-navigation-statt-abschnitten.md):** Es gibt nur noch eine Navigation; Abschnittsrand, Abschnittsnavigation und die Tasten `[`/`]` entfallen. Am Anfang/Ende erscheint nur ein Hinweis. Die übrige Tastenbelegung gilt weiter.

# ADR-011: Tastaturbelegung und Abschnittsgrenzen

**Status:** Akzeptiert (vom Projektverantwortlichen bestätigt) · **Anforderungen:** N-02, N-03, B-06, S-01, Q-08, A-09 · **arc42:** §5.2, §8.3

## Entscheidung
- **Abschnittsrand:** `next`/`previous` am Ende bzw. Anfang meldet nur einen Hinweis (live region). Erst die **bewusste Wiederholung** wechselt den Abschnitt. Direkter Wechsel immer über die sichtbare Abschnittsnavigation. So löst der Rand allein nie einen Wechsel aus.
- **Gemeinsame Tasten:** `N`/`P` weiter/zurück, `]`/`[` Abschnitt, `F` Vollbild.
- **Folien:** Pfeile, Bild auf/ab, Leertaste (Umschalt = zurück), Pos1/Ende.
- **Scroll:** native Scrolltasten werden nicht abgefangen (Container ist fokussierbar); nur `N`/`P` springen zur nächsten/vorigen Szene.
- **Board:** Pfeile schwenken, `+`/`−` zoomen, `0` oder `O` Übersicht, `G` zum Pfad, Bild auf/ab Pfadpunkt, Pos1/Ende erster/letzter Punkt.
- Eingabefelder behalten alle Tasten; Schaltflächen/Links nur Leertaste/Eingabe; Strg/Alt/Meta-Kombinationen bleiben dem Browser.
- Reduzierte Bewegung: Systemeinstellung oder Schalter in der Leiste.

## Offen
Die Belegung ist ein Vorschlag und nicht mit Nutzern erprobt. Das Board bietet eine lineare Leseansicht als nicht-räumliche Alternative; Screenreader-Tests stehen aus.
