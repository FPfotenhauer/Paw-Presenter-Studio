# ADR-004: Eigenständiger HTML-Export und sichere Einbettung

**Status:** Akzeptiert · **Anforderungen:** X-02, X-03, X-06, Q-01, Q-05, A-06 · **arc42:** §7.2, §8.6

## Kontext (Spikes 3 und 5)
Die Datei muss per Doppelklick unter `file://` ohne Netz laufen und darf eingebettete Daten nicht als Code behandeln.

## Entscheidung
- **Player-Bundle:** Vite-Lib-Build als **IIFE** (`player.iife.js`, ca. 47 kB, 14,7 kB gzip), keine Modulimporte, kein `fetch`, keine Drittanbieter-Laufzeitabhängigkeit.
- **HTML-Template:** ein `<style>`, ein `<script type="application/json" id="pps-data">`, ein inline `<script>`. Alle Bilder als `data:`-URLs.
- **JSON-Einbettung:** `<`, `>`, `&`, U+2028/2029 werden als `\uXXXX` ausgegeben; der Player liest `textContent` und `JSON.parse`, dann `validatePlayerData` (nur `data:image/(png|jpeg|webp|gif);base64`).
- **Script-Einbettung:** `</script` wird zu `<\/script`; enthält der Bundle `<!--`, wird der Export abgelehnt (nicht verlustfrei ersetzbar).
- **CSP** per `<meta>`: `default-src 'none'; img-src data:; style-src 'sha256-…'; script-src 'sha256-…'; base-uri 'none'; form-action 'none'`. Die Hashes werden beim Export berechnet. Der Renderer setzt Stile nur über CSSOM (`element.style`), nicht über Style-Attribute, damit die CSP greift.
- **Playerdaten** (`PlayerData`, `playerDataVersion: 1`) sind eine tiefe Kopie ohne Beschreibung, Policies, Rechtehinweise und unverwendete Assets. Der Player friert sie ein.

## Nachweis
E2E: Export im frischen Kontext mit `offline: true` über `file://` in Chromium 161 und Firefox 162; alle Anfragen `file:`/`data:`; keine Konsolenfehler/CSP-Verstöße; Folien, Scroll, Board und Rückkehr getestet. Unit: Injection über Titel, Texte, Tokenwerte, Bundle; manipulierte Playerdaten werden mit Fehlermeldung abgelehnt.

## Folgen / offen
- Datei ca. 70 kB für das Beispielprojekt (davon ca. 47 kB Player, ca. 5 kB CSS, ca. 10 kB Bilder als Base64). Skalierung auf 20 MB Medien (Q-03) ist ungemessen; Base64 vergrößert um ca. 33 %.
- Schriften werden noch nicht eingebettet (nur `system-ui`); WOFF2-Pfad und Lizenzprüfung folgen mit CD-10.
- WebKit/Safari ist nicht getestet. Firefox meldet für sticky + Fortschrittsanzeige einen Performance-Hinweis (kein Fehler), im E2E gezielt ignoriert.
