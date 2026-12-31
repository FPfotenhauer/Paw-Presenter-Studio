# ADR-001: Technologiebasis – Vue 3, TypeScript strict, Vite, statische SPA

**Status:** Akzeptiert · **Anforderungen:** Q-07, Q-06, Q-11 (später) · **arc42:** §2.2, §7.1

## Kontext
Der Editor soll ohne Backend und Telemetrie als statische Anwendung laufen. Vorgabe aus AGENTS.md: Vue 3, TypeScript strict, Vite, npm Workspaces.

## Optionen
1. Statische SPA mit Vue/Vite (gewählt).
2. Desktop-Wrapper oder Backend-first: widerspricht dem MVP-Umfang.

## Entscheidung
Statische SPA. Gepinnte Hauptversionen (siehe `package-lock.json`): Vue 3.5.48, Vite 8.4.6, TypeScript 6.0.x, Vitest 5.1.2, Playwright 1.66.1, Node ≥ 22.12 (getestet mit 24.24.0).
TypeScript bleibt bewusst auf 6.0.x: `typescript-eslint` 8.79 deklariert `typescript <6.1.0`; die verfügbare 7.x wird erst nach Support der Lint-Werkzeuge übernommen.
Relativer `base`-Pfad (`./`), damit der Build in Unterverzeichnissen deploybar ist.

## Folgen
- Der Player wird vor dem Editor gebaut und als Text in den Editor-Build importiert (`npm run build:player`, läuft automatisch in `dev` und `build`).
- Strengere Compiler-Optionen: `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`.
