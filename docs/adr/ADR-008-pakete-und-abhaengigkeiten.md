# ADR-008: Paketschnitt und Abhängigkeitspolitik

**Status:** Akzeptiert · **Anforderungen:** Q-07, Q-12 · **arc42:** §5.1, §5.4

## Entscheidung
npm Workspaces, nur Pakete mit produktivem Code: `model`, `design`, `renderer`, `player`, `editor-core`, `project-storage`, `export-html`, `apps/editor`, dazu `examples` (Beispielprojekt, fiktives Designpaket, Testassets). Das im Entwurf genannte Paket `assets` entfällt vorerst (siehe ADR-002).
Pakete liegen als TypeScript-Quellen vor (`main`/`exports` → `src/index.ts`); nur der Player wird gebündelt.

**Abhängigkeitsregeln sind per ESLint (`no-restricted-imports`) erzwungen**, u. a.: `model` kennt nichts anderes; `player` importiert weder Vue noch `editor-core`, `project-storage` oder `export-html`; `renderer` kennt keinen Player; `project-storage` kennt weder Renderer noch Player. Zusätzlich verbietet die Lint-Konfiguration `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `srcdoc`, `v-html`, `eval`, `new Function`, `any` und unkommentierte `@ts-ignore`.

## Abhängigkeitsprüfung
Laufzeit (Editor): **Vue 3.5.48** (MIT) und **fflate 0.8.4** (MIT). Player und Export-Datei: **keine** Drittanbieter-Laufzeitabhängigkeit. Dev-Werkzeuge siehe [abhaengigkeiten.md](../abhaengigkeiten.md) (Lizenzübersicht). Neue Pakete sind mit Eignung, Version, Lizenz und Offline-Bundlefähigkeit zu begründen.
