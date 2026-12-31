# arc42 – Paw-Presenter-Studio

| Merkmal | Wert |
|---|---|
| Version | 0.1 – Architekturentwurf |
| Stand | 31.12.2026 |
| Status | Vorschlag, vor Implementierung zu validieren |
| Grundlage | [Anforderungen](../anforderungen.md) |

Dieses Dokument folgt den zwölf arc42-Kapiteln. Die genannten Paketnamen, Formate und Schnittstellen sind vorgeschlagene Zielstrukturen. Die Entwicklungsphasen und Spikes sind in den Anforderungen beschrieben. Entscheidungen werden nach den Spikes in einzelnen ADR-Dateien fortgeschrieben.

## 1. Einführung und Ziele

### 1.1 Aufgabenstellung

Ein browserbasierter Präsentationseditor vereint die Erstellung klassischer Folien mit scrollbaren, zeitlich strukturierten und räumlich navigierbaren Inhalten. Die Präsentationen werden als eigenständige HTML-Dateien weitergegeben. Der Viewer benötigt weder einen Server noch die Erstellungsanwendung. Institutionelle Gestaltungsvorgaben werden über versionierte Corporate-Design-Pakete und Layoutvorlagen wiederverwendbar.

Wesentliche Anwendungsfälle:

- Erstellen, visuell bearbeiten und speichern eines Präsentationsprojekts.
- Einbetten von Markdown, lokalen Bildern und grafischen Elementen.
- Kombination mehrerer Navigationsmodi innerhalb einer Präsentation.
- Gestaltung und Wiedergabe einer Timeline als zusammenhängende Geschichte.
- Erstellen eines räumlichen Boards, freies Schwenken/Zoomen und geführter Kamerapfad.
- Auswahl eines institutionellen Designs und Überprüfung definierter Gestaltungsregeln.
- Export und Offlinewiedergabe in einem üblichen Browser.

Details und IDs: [Anforderungen](../anforderungen.md).

### 1.2 Qualitätsziele

| Priorität | Ziel | Konkreter Nutzen | Prüfung |
|---|---|---|---|
| 1 | Unabhängigkeit und Portabilität | Export läuft ohne Editor, Backend oder Netzwerk für lokale Inhalte | Q-01, A-06 |
| 2 | Konsistenz und Datenintegrität | Vorschau/Export identisch genug, Projekte bleiben bearbeitbar | Q-04, Q-09, A-04 |
| 3 | Flexible Präsentationsformen | Wechsel der Modi ohne separate Datenmodelle | N-03, B-05, A-02, A-03 |
| 4 | Corporate Design | Einheitliche, reproduzierbare und prüfbare Markenauftritte | Q-10, A-01, A-05, A-08 |
| 5 | Sicherheit und Zugänglichkeit | Lokale Projekte ohne fremde Skriptausführung und unnötige Barrieren | Q-05, Q-08, A-07, A-09 |
| 6 | Wartbarkeit und Performance | Erweiterbare Modi und Elementtypen, flüssige Board-Wiedergabe | Q-03, Q-07, Q-12, A-10 |

### 1.3 Stakeholder

| Stakeholder | Erwartung |
|---|---|
| Endanwender/Autoren | Einfache grafische Oberfläche, zuverlässige Speicherung und Export |
| Präsentatoren | Klarer Präsentationsfluss und kontrollierbare Navigation |
| Publikum | Lesbare, auch frei erkundbare Inhalte, ohne zusätzliche Software |
| Designverantwortliche | Vorlagen, Designregeln und kontrollierte Versionswechsel |
| Projektverantwortliche | Nachvollziehbare Architektur und offene Lizenzwahl |
| Entwickler | Strikte Typisierung, testbare Grenzen, komponentenbasierte UI |
| Betreiber | Statische, leicht verteilbare Anwendung ohne eigenen Dienstbetrieb im MVP |

## 2. Randbedingungen

### 2.1 Fachlich

- HTML-Export ist ein primäres Produktmerkmal, kein nachgelagerter Konverter.
- Freie Boardnavigation und kontinuierlicher Scrollmodus sind Kernanforderungen.
- Corporate Design hat eigene Daten, Regeln und Versionssemantik.
- Keine Voraussetzung, dass der Anwender HTML, CSS oder JavaScript beherrscht.
- Exportierte Inhalte können sensible oder institutionelle Informationen enthalten; keine ungefragte Übertragung.

### 2.2 Technisch

| Randbedingung | Zielentscheidung |
|---|---|
| Editor | Vue 3, TypeScript strict, Vite |
| Pakete | npm Workspaces, gemeinsamer Lockfile; kein zusätzliches Monorepo-System zum Start nötig |
| Laufzeit | HTML/CSS/JavaScript und DOM; keine Abhängigkeit von Editor-UI |
| Projektmodell | Versioniertes, deklaratives JSON; JSON Schema bzw. gleichwertige Laufzeitvalidierung |
| Persistenz | IndexedDB für lokale Entwürfe/Designbibliothek; herunterladbare Projektarchive |
| Auslieferung | Statischer Editor-Build (HTTPS/localhost); HTML-Export muss separat unter file:// laufen |
| Qualität | Vitest, Playwright, TypeScript-Checks, Lint, GitHub Actions |
| Internationalisierung | Deutsch als erste UI-Sprache; Meldungsschlüssel für weitere Sprachen |
| Lizenzen | Eigener Code: BSD-3-Clause (vom Projektverantwortlichen entschieden, [ADR-009](../adr/ADR-009-lizenz.md)); Drittbibliotheken und weitergegebene Medien getrennt prüfen |

Der Editor muss nach Laden ohne automatische Netzabfragen arbeiten. Vollständiges Offline-Neustarten des Editors ist eine spätere Erweiterung. Die Browser-Speichergrenzen sind plattformabhängig; die Projektdatei bleibt der portable Sicherungsweg.

## 3. Kontextabgrenzung

### 3.1 Fachlicher Kontext

```mermaid
flowchart LR
    Autor[Autor / Präsentator]
    CD[Designverantwortlicher]
    Betrachter[Publikum]
    Studio[Paw-Presenter-Studio]
    Projekt[Bearbeitbares Projektarchiv]
    Paket[Corporate-Design-Paket]
    HTML[Eigenständige HTML-Präsentation]
    CD -->|erstellt / verteilt| Paket
    Paket -->|Import| Studio
    Autor <-->|Erstellen / Bearbeiten| Studio
    Studio <-->|Öffnen / Speichern| Projekt
    Studio -->|Export| HTML
    HTML -->|Wiedergabe im Browser| Betrachter
    HTML -->|Wiedergabe| Autor
```

### 3.2 Technischer Kontext

| Nachbarsystem/Schnittstelle | Aufgabe | Vertrauensgrenze |
|---|---|---|
| Browser DOM, Pointer-/Keyboard-Ereignisse | Darstellung und Eingaben | Browserzugriffe gekapselt; keine externen Skripte nötig |
| IndexedDB | Entwürfe, Autosaves, Design- und Mediendaten | Lokal, origin-gebunden, möglicherweise löschbar |
| Lokales Dateisystem über Dateiauswahl/Download | Projekt-, Design-, Bildimporte; HTML- und Projektexporte | Jede importierte Datei unvertrauenswürdig |
| Statischer Webhost | Editor ausliefern | Kein projektbezogenes Backend; Host sieht übliche HTTP-Anfragen der App-Ladung |
| Browser des Empfängers | HTML-Player ausführen | Kein Dienst für Onlineauthentifizierung notwendig |
| Optional externe Links (MVP) | Bewusste Weiterleitung bei Nutzeraktion | Ziel ist extern; Offlinefunktion dieser Links nicht garantiert |

Keine automatische Kommunikation zu Cloud, Telemetrie, AI oder Live-Datenquellen im MVP.

## 4. Lösungsstrategie

### 4.1 Inhalt, Layout, Navigation und Design entkoppeln

Vier getrennte Verantwortlichkeiten bilden das System:

1. **Dokumentmodell:** Was enthält die Präsentation?
2. **Rendering und Layout:** Wie werden Inhalte und Gestaltung sichtbar?
3. **Navigation:** Wie bewegt sich der Betrachter durch bzw. über Inhalte?
4. **Designauflösung und Regelprüfung:** Welche institutionellen Vorgaben gelten?

Alle Präsentationsformen verwenden dieselben Element- und Szenentypsysteme. Ein Abschnitt wählt die Navigationsstrategie. Eine Timeline ist im MVP eine strukturelle Vorlage mit Stationen für Scroll oder Board; sie erzwingt keine vierte Laufzeit.

Ein Wechsel des Abschnittsmodus wird im Editor explizit bestätigt. Beim Wechsel in einen Boardabschnitt erzeugt der Editor deterministische Standardplatzierungen, vorhandene Boarddaten bleiben bei einem Moduswechsel nur erhalten, sofern sie im Editor als reversibler Entwurf verwaltet werden; das persistierte aktive Abschnittsmodell enthält ausschließlich die zum Modus gehörenden Daten. Verlust relevanter Layoutdaten erfordert Hinweis und Undo-Möglichkeit.

### 4.2 Webnative Präsentationslaufzeit statt Bindung an ein Framework

Die grundlegenden Modi sollen über eine kleine eigene, DOM-basierte Präsentationslaufzeit realisiert werden:

| Modus | Rendering/Layout | Steuerung |
|---|---|---|
| Folien | Eine aktive Szene im Viewport, skaliert auf logische Szenengröße | Index, Tastatur, Buttons, optional Überblendung |
| Scroll | Geordnete Szenen als Dokumentfluss mit nativer Scrollposition | Browser-Scroll, Anker, Fortschrittsanzeige |
| Board | DOM-basierte Szenen in einem transformierten Welt-Container | Kamera, Pan/Zoom, Fokuspunkte, Pfad |

Reveal.js war ein naheliegender Vorschlag für klassische Folien. Die erweiterten Anforderungen machen eine übergreifende eigene Navigationsabstraktion nötig. Reveal.js **kann im Spike als isolierter Folienadapter evaluiert werden**, ist aber nicht gesetzt und darf keine Projektdatenformate, Board-Kamera oder Scrollsteuerung vorgeben. Vorläufige Empfehlung: zunächst den einfachen Folienmodus selbst implementieren, um Eingabekonflikte und doppelte Playerlaufzeiten zu vermeiden.

### 4.3 Strategie der Technologieauswahl

| Zweck | Ansatz/Vorschlag |
|---|---|
| Visuelle Bearbeitung | Vue-Komponenten, Pointer Events; optional Moveable nach Spike für Handles; fachliche Koordinaten bleiben eigene Logik |
| Markdown | Parser mit deaktiviertem rohem HTML, URL-Prüfung und Sanitisierung; Parserwahl nach Vergleich |
| Rich Text (Ausbau) | Tiptap oder vergleichbare strukturierte Lösung; kein unkontrolliertes HTML als Datenmodell |
| Medien | Content-ID, binäre Assets im lokalen Archiv/IndexedDB, Resolver für Player |
| Archive | ZIP-Bibliothek mit zuverlässiger Größenkontrolle und sicheren Pfadregeln, z. B. fflate/JSZip nach Spike |
| Rendering | gemeinsame DOM-Elementrenderer und CSS; kein ausschließliches Bitmap-/Canvas-Format |
| CI und Tests | Build, Typecheck, Lint, Unit-/Integrations-/Browser- und Exporttests |

Keine Bibliotheksversion wird vor Prüfung der verfügbaren Versionen, Lizenz, Wartbarkeit und Exporttauglichkeit festgelegt. Betriebs- und Dateiformate hängen nicht von einer konkreten Bearbeitungsbibliothek ab.

## 5. Bausteinsicht

### 5.1 Ebene 1 – Paketübersicht

```mermaid
flowchart TD
    Editor[apps/editor · Vue UI]
    Core[packages/editor-core · Commands / Document Store]
    Storage[packages/project-storage · Archive / IndexedDB Adapter]
    Export[packages/export-html · Erstellung der HTML-Datei]
    Runtime[packages/player · Navigation und Wiedergabe]
    Renderer[packages/renderer · DOM / Layout]
    Design[packages/design · Auflösung / Policy / Vorlagen]
    Model[packages/model · Typen / Schema / Migration]
    Assets[packages/assets · Asset-Validierung / Resolver]
    Editor --> Core
    Editor --> Storage
    Editor --> Export
    Editor --> Runtime
    Editor --> Renderer
    Core --> Model
    Core --> Design
    Storage --> Model
    Storage --> Assets
    Storage --> Design
    Export --> Model
    Export --> Design
    Export --> Assets
    Export --> Runtime
    Runtime --> Renderer
    Runtime --> Model
    Renderer --> Model
    Renderer --> Design
    Renderer --> Assets
    Design --> Model
    Assets --> Model
```

Pfeile zeigen zulässige Abhängigkeiten, nicht den Aufruf jedes Pakets in jeder Laufzeit. Der Export baut bzw. bettet das Player-Artefakt ein. Der Player kennt keine Vue-Editor-Komponenten, Projektarchiv- oder IndexedDB-Logik. Die Kernlogik kennt keine DOM-Interaktionen. Zyklische Paketabhängigkeiten sind unzulässig.

| Baustein | Verantwortung | Wichtige Grenze |
|---|---|---|
| model | Stabile IDs, Dokumenttypen, Laufzeitvalidierung, Schemaversionen, Migrationen | Rein, unabhängig von Vue, DOM, ZIP und Datenbank |
| design | Tokenauflösung, Layoutinstanziierung, Snapshot, Regelprüfung, Upgrade-Vorschau | Liefert strukturierte Daten und Diagnosen, nicht beliebigen CSS-Code |
| assets | Medien-ID, MIME-/Größenprüfung, Asset-Verzeichnis und Resolver-Vertrag | Keine hardcodierten externen URLs; Resolver erhält validierte Asset-Daten |
| editor-core | Selektion, Dokument-Commands, History, Änderungsvalidierung | Dokumentzustand zentral; Vue-Store als UI-Adapter |
| renderer | Scene-/Elementrenderer, skalierte Darstellung, sichere Ausgabe | Gemeinsames Rendering in Editor, Vorschau und Export |
| player | Modussteuerung, Abschnittsnavigation, Kamerazustände und Eingaben | Nur Laufzeitzustand; verändert Dokument nicht |
| project-storage | Archive, Import/Export des bearbeitbaren Projekts, IndexedDB | Transaktionaler Import, Quota-Fehler, kein Zugriff im HTML-Player |
| export-html | Validierung, Reduktion auf Playerdaten, Bundle/Assets sicher in HTML einbetten | Keine Editorhistorie, private Notizen, Secrets oder externen Abhängigkeiten |
| apps/editor | UI, Shortcuts, Eigenschaften, Vorlagen-/Paketverwaltung und Vorschau | Orchestriert, enthält keine zweite fachliche Datenlogik |

### 5.2 Ebene 2 – Player

Der Player koordiniert mehrere Strategien über einen gemeinsamen Vertrag. Die konkreten Implementierungen arbeiten auf normalisierten, schreibgeschützten Daten. Die aktiven Strategien registrieren Eingaberegeln und räumen Eventlistener beim Moduswechsel wieder auf.

```ts
// Entwurf einer Schnittstelle, kein bereits verbindlicher Bibliothekscode
interface NavigationController {
  mount(context: NavigationContext, restore?: SectionViewState): void;
  next(): NavigationResult;
  previous(): NavigationResult;
  focus(target: NavigationTarget): boolean;
  snapshot(): SectionViewState;
  dispose(): void;
}

type NavigationResult = "moved" | "at-section-boundary" | "not-applicable";
```

Der übergeordnete SectionCoordinator entscheidet bei einer Grenze, ob sichtbare Nutzeraktion den nächsten Abschnitt öffnet. Ein Story-Ende, das Ende des Scrollbereichs oder der Boardrand allein löst keinen abrupten Wechsel aus. Innerhalb des Boards besitzt der Controller getrennte Zustände für den geführten Pfad und freie Kameranavigation.

| Komponente | Zuständigkeit |
|---|---|
| SectionCoordinator | Aktiver Abschnitt, Moduswechsel, Erhalt temporärer Positionszustände |
| SlideController | Aktive Szeneninstanz, diskrete Navigation |
| ScrollController | Scrollposition, aktives Ankerziel, Sichtbarkeitsbestimmung, native Eingaben |
| BoardController | Kamera, Pfadindex, freie/geführte Navigation |
| InputRouter | Kontextbezogene Tastatur-/Pointer-/Touch-Steuerung, Fokus und Konfliktvermeidung |
| CameraMath | Welt-/Viewport-Transformationen, zoomfeste Bezugspunkte, fit-to-content |
| PlayerShell | Navigationsleiste, Vollbildanfrage, Fortschritt, lineare alternative Boardansicht |

### 5.3 Ebene 2 – Editor

- DocumentStore hält genau eine autoritative bearbeitbare Dokumentinstanz.
- Dokumentänderungen erfolgen durch typisierte Commands, z. B. `MoveElement`, `AddScene`, `MoveBoardPlacement`, `ChangeDesignToken`, `UpgradeDesignSnapshot`.
- History speichert eine rückgängig machbare Transaktion pro sinnvoller Aktion. Ein Pointer-Drag erzeugt eine temporäre Vorschau und am Ende einen Command, nicht Hunderte Undo-Einträge.
- Selection/UI-Zoom werden separat gehalten und nicht mit Projektänderungen vermischt.
- Boardeditor unterscheidet **Szenenplatzierung** in der Welt von **Elementpositionierung** innerhalb einer ausgewählten Szene.
- Properties-/Designpanel verwendet das gleiche Regel- und Tokenmodell wie die Exportvalidierung.
- Export/Vorschau erhalten einen unveränderlichen Dokument-Snapshot, keine live mutierbare Editorreferenz.

### 5.4 Vorgesehene Repositorystruktur

```text
Paw-Presenter-Studio/
├── apps/
│   └── editor/
│       └── src/
│           ├── components/
│           ├── views/
│           ├── stores/
│           ├── composables/
│           └── i18n/
├── packages/
│   ├── model/
│   ├── design/
│   ├── assets/
│   ├── editor-core/
│   ├── renderer/
│   ├── player/
│   ├── project-storage/
│   └── export-html/
├── examples/
│   ├── design-packs/
│   └── projects/
├── tests/
│   ├── e2e/
│   ├── fixtures/
│   └── visual/
├── docs/
│   ├── anforderungen.md
│   ├── arc42/arc42.md
│   └── adr/                  # Entscheidungen nach Spikes
├── .github/workflows/
├── AGENTS.md
├── README.md
├── package.json
└── package-lock.json
```

Jede Vue-Komponente soll eigenständig bearbeitbar bleiben; keine monolithische Editor-Datei. Paketgrenzen sind zunächst logisch und können beim ersten Schnitt schlank implementiert werden. Kein leerer Paketballast ohne produktiven Code.

## 6. Laufzeitsicht

### 6.1 Autor erstellt Projekt mit Designpaket

```mermaid
sequenceDiagram
    actor A as Autor
    participant E as Editor
    participant S as ProjectStorage
    participant D as Design
    participant C as EditorCore
    participant R as Renderer
    A->>E: Paket importieren
    E->>S: Archiv sicher lesen und validieren
    S->>D: Manifest / Assetreferenzen prüfen
    D-->>E: Validiertes Paket + Diagnosen
    A->>E: Neues Projekt aus Vorlage
    E->>D: Snapshot + Layout instanziieren
    E->>C: CreateProject(DesignSnapshot, Scene)
    C-->>R: Dokument-Snapshot
    R-->>E: Darstellung
    C-->>S: Autosave nach Änderung
```

Fehlerhafter Paketimport ändert die aktuelle Bibliothek und das Dokument nicht. Eingebettete Fonts und Logos werden vor Verwendung validiert.

### 6.2 Modusübergreifende Wiedergabe

```mermaid
flowchart LR
    A[Einführung · Folien]
    B[Historie · Scroll]
    C[Architektur · Board]
    D[Fazit · Folien]
    A -->|Abschnitt wechseln| B
    B -->|Abschnitt wechseln| C
    C -->|Abschnitt wechseln| D
    D -.->|Zurück / restaurieren| C
    C --> E[Geführter Pfad P1,P2,P3]
    E --> F[Freie Kamera]
    F -->|Zum Pfad| E
```

Die Abschnittspositionen werden im temporären Playerzustand gehalten. Ein Rückwechsel restauriert den zuletzt besuchten Zustand derselben Player-Sitzung, beim erstmaligen Besuch gilt der Startzustand. Beim Boardwechsel in freie Navigation wird der zuletzt geführte Pfadpunkt nicht verloren.

### 6.3 HTML-Export und Offlinewiedergabe

```mermaid
sequenceDiagram
    actor A as Autor
    participant E as Editor
    participant X as Export
    participant V as Validator / Design
    participant R as Player Bundle + Assets
    actor B as Betrachter
    A->>E: HTML exportieren
    E->>X: Schreibgeschützter Dokument-Snapshot
    X->>V: Struktur, Referenzen, Regeln, Medien prüfen
    V-->>X: Diagnosen
    alt Blockierende Fehler
        X-->>E: Export abgebrochen, konkrete Fehler
    else Zulässig
        X->>R: Player und erlaubte lokale Ressourcen einbetten
        R-->>X: Offlinefähige HTML-Ausgabe
        X-->>A: Download als HTML
        B->>R: Datei lokal im Browser öffnen
        R-->>B: Validierter Startzustand + Navigation
    end
```

### 6.4 Designpaket aktualisieren

1. Neue Paketversion installieren, alte weiterhin verfügbar halten.
2. Projekt-Snapshot und neue Fassung vergleichen: Token-Änderungen, fehlende Rollen, entfernte Assets, geänderte Layouts und neue Regeln.
3. Ergebnis als Upgrade-Vorschau anzeigen.
4. Nutzer bestätigt explizit. Neue Vorlage wird nicht ungefragt auf bereits bearbeitete Szenen angewendet.
5. Token-/Policy-Referenzen und feste Markenelemente werden gemäß dokumentierter Migrationsregeln aufgelöst. Nicht automatisch auflösbare Konflikte erfordern Korrektur.
6. Upgrade als Undo-fähige Dokumenttransaktion ausführen, anschließend vollständig validieren und speichern.

### 6.5 Importfehler / Speicherfehler

Zuerst in einem temporären, nicht aktiven Dokument laden, Archivlimit/Schema/Assets/Referenzen prüfen, gegebenenfalls unterstützte Migrationen anwenden, erneut prüfen, dann atomar übernehmen. Fehler führen zu konkreter Diagnose und lassen den aktuellen Entwurf unverändert. Autosave schreibt Dokument und zugehörige Assetreferenzen konsistent; bei Quota- oder Transaktionsfehler bleibt die letzte erfolgreiche Fassung verfügbar. Nutzer erhält Hinweis, das bearbeitbare Projekt herunterzuladen.

## 7. Verteilungssicht

### 7.1 Editorbetrieb

```mermaid
flowchart LR
    Host[Statischer HTTPS-Webhost]
    subgraph Arbeitsplatz-Autor
      UI[Browser: Vue Editor + Player-Vorschau]
      DB[(IndexedDB)]
      Dateien[Lokale Projekt- und Designarchive]
      UI <--> DB
      UI <--> Dateien
    end
    Host -->|index.html + lokale App-Assets| UI
    UI -->|Download| HTML[Standalone HTML]
    HTML --> Viewer[Beliebiges unterstütztes Browserprofil]
```

Vorgesehener Build: `npm run build` erzeugt einen statisch auslieferbaren Vite-Build unter `apps/editor/dist/`. Ein relativer oder konfigurierbarer Base-Pfad ermöglicht Deployment in einem Unterverzeichnis (z. B. GitHub Pages). Kein Docker, Java-Backend oder Datenbankserver erforderlich. Ein optionaler späterer Desktopwrapper liegt außerhalb der MVP-Architektur.

### 7.2 Exportbetrieb

```text
praesentation.html
  ├─ Dokumenthülle, Metadaten und zugängliche Navigation
  ├─ lokale Player-CSS-Regeln
  ├─ eingebettete, sichere Präsentationsdaten
  ├─ lokale Bilder und erlaubte Schriften
  └─ gebündeltes Player-JavaScript
```

Die Datei soll sowohl lokal per `file://` als auch auf einem statischen Webserver funktionieren. Keine dynamischen Modulimporte, Asset-Fetches oder Annahme eines HTTP-Origin im Export-Startpfad. Das Startskript wird als eigenständiges, nicht von Modulauflösung abhängiges Bundle produziert (z. B. IIFE, im Spike zu belegen). Kein externer CSS-/Font-CDN.

Die HTML-Ausgabe wird aus einem kontrollierten Template erzeugt; Bundle und Ressourcen werden sicher eingebettet. Eine eingebettete Datenstruktur darf nicht als ausführbarer Code behandelt werden. Große Medien verursachen erhebliche Dateigröße und Speicherbedarf; eine spätere ZIP-Ausgabe kann separate Assets nutzen.

## 8. Querschnittliche Konzepte

### 8.1 Versioniertes Dokumentmodell

Vorgeschlagene logisch getrennte Entitäten:

| Entität | Wesentliche Eigenschaften |
|---|---|
| PresentationDocument | schemaVersion, id, title, size, designSnapshot, scenes, sections, assets |
| Scene | stabile id, title, background, layoutRef, elements, readingOrder |
| Element | discriminated union per type, id, rect, zIndex, content, style/role |
| Section | id, title, mode, geordnete Szeneninstanzen oder Boardplatzierungen |
| SceneInstance | id, sceneId; Referenz mehrerer Abschnitte auf dieselbe Szene ist datenmodellseitig möglich |
| BoardPlacement | id, sceneId, x/y, scale; logische Größe aus referenzierter Szene |
| FocusPoint | id, label, zoomFactor, centerX/centerY |
| BoardPath | geordnete FocusPoint-IDs; kein Sortieren nach Raumkoordinaten |
| TimelineStation | id, label, sceneInstance-/placement-Referenz, optional date/ordinal |
| DesignSnapshot | vollständige ausgewählte Paketfassung und Assetreferenzen |
| AssetDescriptor | id, path, mime, size, hash, Herkunft/Lizenz, Exportfreigabe-Hinweis |

Im MVP werden Szenen beim Einfügen standardmäßig als unabhängig bearbeitbare Inhalte erzeugt. Eine spätere explizite Wiederverwendung desselben Szeneninhalts ist vom Modell bereits unterstützt; Löschen einer referenzierten Szene erfordert Referenzprüfung. Die UI muss eindeutig zwischen Szeneninhalt und Instanz/Platzierung unterscheiden.

```mermaid
erDiagram
    PRESENTATION ||--|| DESIGN_SNAPSHOT : verwendet
    PRESENTATION ||--o{ SCENE : enthaelt
    PRESENTATION ||--o{ SECTION : gliedert
    PRESENTATION ||--o{ ASSET : speichert
    SCENE ||--o{ ELEMENT : enthaelt
    SECTION ||--o{ SCENE_INSTANCE : platziert
    SCENE ||--o{ SCENE_INSTANCE : referenziert
    SECTION ||--o{ FOCUS_POINT : definiert
    SECTION ||--o{ TIMELINE_STATION : ordnet
```

Beispiel eines **absichtlich verkürzten Modell-Ausschnitts** (illustrativ, kein vollständiges Importschema):

```json
{
  "schemaVersion": 1,
  "id": "p-example",
  "title": "Digitale Schulverwaltung",
  "size": { "width": 1920, "height": 1080 },
  "designSnapshot": {
    "packId": "institution-example",
    "packVersion": "1.0.0",
    "tokens": { "color.primary": "#176B52" }
  },
  "scenes": [
    {
      "id": "intro",
      "title": "Einführung",
      "layoutRef": "title",
      "background": { "token": "color.surface" },
      "elements": [
        {
          "id": "heading",
          "type": "text",
          "rect": { "x": 100, "y": 120, "width": 1600, "height": 200 },
          "zIndex": 0,
          "content": "Digitale Schulverwaltung",
          "style": { "textRole": "heading" }
        }
      ],
      "readingOrder": ["heading"]
    },
    { "id": "history", "title": "Entwicklung", "elements": [], "readingOrder": [] },
    { "id": "architecture", "title": "Architektur", "elements": [], "readingOrder": [] },
    { "id": "outlook", "title": "Ausblick", "elements": [], "readingOrder": [] }
  ],
  "sections": [
    {
      "id": "start",
      "title": "Einstieg",
      "mode": "slides",
      "instances": [{ "id": "i-intro", "sceneId": "intro" }]
    },
    {
      "id": "story",
      "title": "Historie",
      "mode": "scroll",
      "axis": "vertical",
      "instances": [{ "id": "i-history", "sceneId": "history" }],
      "timeline": { "stations": [{ "id": "t1", "label": "Beginn", "instanceId": "i-history" }] }
    },
    {
      "id": "overview",
      "title": "Architekturboard",
      "mode": "board",
      "placements": [
        { "id": "b1", "sceneId": "architecture", "x": 0, "y": 0, "scale": 1 },
        { "id": "b2", "sceneId": "outlook", "x": 2500, "y": 500, "scale": 0.8 }
      ],
      "focusPoints": [
        { "id": "f1", "label": "Architektur", "centerX": 960, "centerY": 540, "zoomFactor": 1 },
        { "id": "f2", "label": "Ausblick", "centerX": 3268, "centerY": 932, "zoomFactor": 1.2 }
      ],
      "path": ["f1", "f2"]
    },
    {
      "id": "end",
      "title": "Fazit",
      "mode": "slides",
      "instances": [{ "id": "i-outlook", "sceneId": "outlook" }]
    }
  ],
  "assets": []
}
```

Im vollständigen Modell fehlen hier beispielhaft u. a. alle Snapshot-Tokens, Layout- und Policydefinitionen. Ein diskriminierter `Section`-Typ verhindert unzulässige Kombinationen von `mode` und Feldern. Identifikatoren sind stabile, dokumentweit eindeutige IDs; Referenzen werden validiert. Koordinaten und Größen sind endliche Zahlen in definierten Grenzen, kein NaN/Infinity. Layer-Reihenfolge und zugängliche Lesereihenfolge sind separate Konzepte.

### 8.2 Rendering und Skalierung

- Logische Szenengröße standardmäßig 1920 × 1080; Projekt kann beim Neuanlegen andere Seitenverhältnisse wählen.
- Szene wird in Editor, Slide-, Scroll- und Boardansicht auf dieselbe logische Geometrie gerendert. Ein CSS-Transform skaliert die Darstellung; keine Speicherung von Bildschirm-Pixelwerten.
- Scroll-Szenen liegen im normalen Dokumentfluss mit Wrapper in der tatsächlich skalierten Höhe. Überlappungen, leere künstliche Scrollflächen und abgeschnittene Inhalte werden vermieden.
- Zoom- und Layoutänderungen des Browsers werden berücksichtigt; die traditionelle Leinwand selbst wird im MVP nicht automatisch umgebrochen. Bei kleinen Viewports gibt es eine zugängliche lineare Lesedarstellung bzw. fokussierbare Inhalte mit kontrolliertem Vergrößern. Responsive Flow-Szenen sind Erweiterung.
- Elemente werden über eine Renderer-Registry nach typisiertem, validiertem Inhalt dargestellt; Text über sichere Textknoten, Markdown über geprüfte Ausgabe.
- Editor-Overlays (Handles, Selektion, Raster) gehören nicht zum Präsentationsrenderer. Die exportierte Datei enthält keine Bearbeitungstools.
- Für große Boards rendert der Player zunächst einfache DOM-Szenen, optimiert danach optional sichtbare Bereiche; Virtualisierung darf Fokus/Lesereihenfolge nicht unzugänglich machen.

### 8.3 Kameramathematik und Navigation

Weltkoordinaten sind unabhängig von Viewportgröße. Eine Fokusposition speichert den Mittelpunkt und einen Zoomfaktor relativ zu einem viewportabhängigen Basisfit der logischen Szenengröße. Bei verfügbarer Boardbreite `W`, Höhe `H`, Szenengröße `sw × sh` und gespeicherten Werten `(cx, cy, z)`:

```text
baseScale = min(W / sw, H / sh)
effectiveScale = baseScale * z
screenX = (worldX - cx) * effectiveScale + W / 2
screenY = (worldY - cy) * effectiveScale + H / 2
worldX = (screenX - W / 2) / effectiveScale + cx
worldY = (screenY - H / 2) / effectiveScale + cy
```

`z > 0`; Grenzen und Weltkoordinaten werden im Spike festgelegt und als Konstanten inkl. Grenztests dokumentiert. Die Kamera speichert keine rohen CSS-Translationen. Beim Zoomen zum Pointer muss der Weltpunkt unter dem Pointer unverändert bleiben; dazu Mittelpunkt aus der inversen Transformation neu berechnen. Fit-to-content berechnet die Bounding Box aller gültigen Platzierungen mit Randabstand.

Pointer Events, Pointer-Capture nur bei tatsächlichem Drag, requestAnimationFrame für visuelle Aktualisierungen, begrenzte Animationen von Kamera zu Kamera. Keine Neuberechnung aller Szenen bei jedem Pointerevent. Navigation ignoriert Tastendrücke in Eingabefeldern oder anderen aktiven interaktiven Elementen. Board-Interaktion ist innerhalb der Boardfläche begrenzt; außerhalb darf native Browsernavigation nicht abgefangen werden.

Scrollposition wird aus tatsächlichem Inhalt bzw. aktiver Instanz plus relativem Offset gespeichert; bei Viewportwechsel wird sie geklemmt oder an die Instanz angepasst. Bei `prefers-reduced-motion` und manueller Einstellung keine erzwungene animierte Kamerafahrt, kein automatisches Scroll-Animationserfordernis. Sichtbare Steuerung und Pfad-/Inhaltsliste stellen eine nicht-räumliche Alternative dar.

### 8.4 Corporate-Design-System

Designpakete bestehen aus Daten, nicht aus ausführbaren Plugins. Enthalten sind:

1. **Metadaten:** Paket-ID, sichtbarer Name, Version, Schema, optional Urheber, Hinweise.
2. **Design-Tokens:** semantische Farbrollen, Schriftfamilien, Textrollen, Schriftgrößen, Abstände und weitere zugelassene Werte.
3. **Markenressourcen:** Logos, lokale Fonts, Hintergrundbilder; Asset-IDs und Herkunft.
4. **Layoutvorlagen:** feste Elemente, Inhaltsplatzhalter, Schutzbereiche, Rollen, Standardpositionen. Vorlagen definieren Szenen und ggf. Board-/Abschnittschrome auf deklarativem Niveau.
5. **Policies:** strukturierte Regeln mit ID, Zielbereich, Priorität und Diagnose.
6. **Kompatibilität:** Paket- und Schemaversion sowie optional spätere Migrationshinweise.

Beispiel für einen **gekürzten Designpaket-Ausschnitt**, noch kein beschlossenes Importschema:

```json
{
  "schemaVersion": 1,
  "id": "institution-example",
  "name": "Beispiel-Institution",
  "version": "1.0.0",
  "tokens": {
    "color.primary": "#176B52",
    "color.text": "#183241",
    "color.surface": "#FFFFFF",
    "font.body": "system-ui",
    "font.heading": "system-ui",
    "size.heading": 64,
    "space.margin": 80
  },
  "assets": [
    {
      "id": "brand-logo",
      "path": "assets/brand-logo.png",
      "mime": "image/png",
      "rightsNote": "Nur Platzhalter; Nutzungsrecht muss vor Export geklärt sein"
    }
  ],
  "templates": [
    {
      "id": "title",
      "name": "Titelszene",
      "modes": ["slides", "scroll", "board"],
      "fixedElements": [
        {
          "id": "logo",
          "type": "image",
          "assetId": "brand-logo",
          "rect": { "x": 1550, "y": 80, "width": 280, "height": 120 },
          "locked": true
        }
      ],
      "slots": [
        {
          "id": "title",
          "type": "text",
          "textRole": "heading",
          "rect": { "x": 100, "y": 290, "width": 1700, "height": 250 }
        }
      ],
      "clearZones": [
        { "id": "logo-clearspace", "rect": { "x": 1520, "y": 50, "width": 340, "height": 180 } }
      ]
    }
  ],
  "policies": [
    {
      "id": "require-logo",
      "type": "requiredFixedElement",
      "templateIds": ["title"],
      "elementId": "logo",
      "severity": "error"
    },
    {
      "id": "brand-font",
      "type": "allowedFonts",
      "roles": ["heading", "body"],
      "allowedFontFamilies": ["system-ui"],
      "severity": "error",
      "lockOverride": true
    },
    {
      "id": "logo-clearspace",
      "type": "protectedZone",
      "templateIds": ["title"],
      "zoneId": "logo-clearspace",
      "severity": "warning"
    }
  ]
}
```

Das Beispiel enthält fiktive Tokens und kein tatsächliches institutionelles Logo oder verbindliches Landesdesign. Der später zu definierende Validator kontrolliert alle Referenzen, z. B. Rollennamen, Vorlagen, Schutzbereiche und Asset-IDs.

#### Auflösung und Vererbung

Zulässige Gestaltung wird in nachvollziehbarer Reihenfolge aufgelöst:

```text
System-Defaults
  → Paket-Token und Textrolle aus dem fixierten Design-Snapshot
    → Layout-/Platzhaltervorgabe
      → erlaubte Projektüberschreibung
        → erlaubte Elementüberschreibung
```

Policies sind keine zusätzliche Stylingebene. Sie beschränken die Zulässigkeit in allen Ebenen. Eine gesperrte lokale Überschreibung kann auch nicht über eine tiefer liegende Ebene aktiviert werden. Stylewerte werden vorzugsweise über typisierte Tokenreferenzen gespeichert; freier CSS-Text ist nicht erlaubt.

Feste Layout-/Markenelemente werden deterministisch aus dem Snapshot als eigener Render-Layer aufgebaut (nicht als reguläre löschbare Inhaltselemente). Projektinstanzen speichern Layoutreferenz und bearbeitete Inhalte. Der Validator überprüft z. B. wirksame Präsenz von Pflichtmarken, erzwungene Tokens, überdeckte Schutzbereiche und unzulässige Überschreibungsdaten. Feste Elemente dürfen nicht durch normale Elemente verdeckt werden, soweit die Designpolicy das verbietet. Vorlagenupdates verändern bestehende Projekte nur über explizites Upgrade.

Policies werden als `info | warning | error` diagnostiziert; Fehler blockieren Veröffentlichung/HTML-Export, Warnungen benötigen Bestätigung gemäß UI-Vorgabe. Formal beschädigte Datensätze blockieren Import. Semantische Designverstöße in sonst gültigen Dokumenten können dagegen importiert und im Editor korrigiert werden. Jede Diagnose hat Code, Pfad, Szenen-/Abschnitts-ID, Regel-ID und verständliche Meldung.

#### Corporate Design über verschiedene Modi

- **Folien:** feste Markenebene innerhalb der Szene; Titel- und Inhaltslayout.
- **Scroll:** Markenebene pro Szene oder explizit definierter Abschnittskopf; keine duplizierten, ständig mitscrollenden Playerlogos, sofern das Paket nicht so konfiguriert ist.
- **Board:** Markenregeln pro Szene sowie optional ein unveränderliches Branding im Player-Rahmen. Logos in der Welt skalieren mit der Szene; Rahmenmarken bleiben viewportbezogen. Kamerapfad und Lesereihenfolge verändern das Design nicht.

Die Pflicht ist pro Geltungsbereich zu prüfen; wird z. B. ein ständig sichtbares Logo gefordert, reicht ein weit entferntes Logo auf der Weltfläche nicht aus.

### 8.5 Dateiformate und Versionierung

Vorschlag für Dateiendungen (noch nicht standardisiert):

| Typ | Endung | Interner Aufbau |
|---|---|---|
| Projekt | `.hpres` | ZIP mit `manifest.json`, `design/manifest.json`, `assets/<id>.<ext>` |
| Designpaket | `.hdesign` | ZIP mit `manifest.json`, `assets/<id>.<ext>` |
| Präsentation | `.html` | Selbstständige Player-Ausgabe |
| Mehrdatei-Ausgabe (Ausbau) | `.zip` | HTML, Player und Assets |

Manifestreferenzen verwenden interne Asset-IDs, keine absoluten Pfade und keine frei austauschbaren Netzwerk-URLs. Im Projektarchiv gibt es ein dedupliziertes Assetverzeichnis für Inhalte und eingebettete Designressourcen. `schemaVersion` ist eine Ganzzahl für strukturelle Modellmigration; Paketversion (z. B. SemVer) identifiziert eine inhaltliche Designfassung. Beide sind getrennte Größen.

Migrationen laufen schrittweise von alten Schemaversionen zur aktuellen Version, werden getestet und ändern Originaldateien nicht ungefragt. Unbekannte neuere Versionen werden mit verständlicher Fehlermeldung abgelehnt. Player erhält eine beim Export abgeleitete, eigenständig versionierte Playerdatenstruktur, nicht das vollständige Autorendokument. Ein alter HTML-Export enthält seinen zugehörigen Player und bleibt unabhängig von einem späteren Editor-Update.

### 8.6 Sicherheit, Datenschutz, Rechte

Bedrohungsmodell: fremde Projektarchive, Designpakete, Medien, Markdown, HTML-Daten und versehentlich enthaltene private Informationen.

- ZIP-Einträge nur aus erwarteten relativen Pfaden lesen; `..`, absolute Pfade, Duplikatpfade, unerwartete Typen und übermäßige Dekompression ablehnen. Vor Entpacken verfügbare Metadaten und währenddessen tatsächlich entpackte Größen prüfen. Vorgeschlagene Anfangslimits im Spike prüfen (z. B. 100 MiB komprimiert, 200 MiB entpackt, 1.000 Einträge, 30 MiB pro Asset).
- Laufzeitvalidierung mit streng typisierten Daten, Begrenzung von Textlängen/Elementmengen, validierten MIME-Typen und Datei-Signaturen. Abweichungen kontrolliert melden.
- Kein `eval`, keine Ausführung von Autoren-JavaScript, kein rohes HTML aus Markdown. Linkprotokolle freigeben (z. B. `https:`, `http:`, `mailto:` und interne IDs), gefährliche URLs und Eventhandler verwerfen; Markdown-Bilder nur über geprüfte eigene Assetreferenzen. Externe Links bewusst anklickbar, nicht vorladen.
- JSON sicher serialisieren und insbesondere `<` in eingebetteten JSON-Script-Daten escapen, um ein vorzeitiges Schließen des Elements zu verhindern; keine direkte Interpolation von Projektinhalt in ausführbares JS. Kontrollierte Script-/Style-Templates und Injection-Tests auch auf Dateinamen/Titel/Tokenwerte.
- Nur freigegebene Rasterbilder und lokale Fontformate (z. B. WOFF2 nach Validierung) im MVP. SVG/HTML-Import erst mit eigener Sanitisierungs-/Isolationsstrategie.
- Player ohne Netzwerkzugriffe gestalten; restriktive, exporttaugliche CSP soweit sinnvoll und browserübergreifend geprüft (z. B. keine Verbindungen, nur kontrollierter Scriptinhalt, eingebettete Medien). CSP ergänzt Validierung, ersetzt sie nicht.
- Keine Zugangsdaten/Secrets in Präsentationsdaten, keine privaten Notizen/Autosave-/History-Daten im Viewer.
- Offline-Export ist frei kopierbar und editierbar; keine Zusage von DRM, Vertraulichkeit nach Weitergabe oder manipulationssicheren Designregeln. Lokale Daten liegen unverschlüsselt im Browserprofil, soweit keine Plattformverschlüsselung greift.
- Font-, Bild- und Logorechte müssen separat geprüft werden. Eingebettete Lizenz-/Exportfreigabemetadaten dienen der Dokumentation und technischen Prüfung, ersetzen keine rechtliche Beurteilung.

### 8.7 State Management und Fehlerbehandlung

Projektzustand ist von UI- und Playerzustand getrennt. History-Operationen verwenden stabile IDs und atomare Dokumentänderungen. Bei jeder Änderung wird lokal/incrementell validiert; beim Import und Export vollständig. Autosave ist debounced, nicht auf den Exportpfad angewiesen und informiert über letzten erfolgreichen Zeitpunkt. Große Medien werden über Asset-IDs referenziert, nicht bei jedem Undo kopiert. Nicht mehr referenzierte Assets werden erst nach Prüfung gegen aktive und History-/Autosave-Referenzen entfernt.

Fehlerkategorien: Struktur/Migration, Asset/Archiv, Designpolicy, Browser-Quota/IO, Rendering/Export. Alle erhalten stabile Codes und nutzerverständliche deutsche Meldungen. Protokollierung erfolgt lokal ohne automatisches Ausleiten von Inhalten.

### 8.8 Qualitätssicherung

| Ebene | Gegenstand |
|---|---|
| Unit | Modell und Migration, geometrische Transformation, Zoomanker, Pfadlogik, Markdown-Sicherheit, Tokenvererbung, Policies |
| Integration | Projekt-/Designarchiv-Roundtrip, Fehlerimport, Autosave, Renderer/Design, HTML-Sicherheit |
| E2E | Autorenschnitt bis HTML-Download und Mischmodus-Wiedergabe unter file:// ohne Netz |
| Visuell | Referenzbilder für Templates, Markenlayer, Szene im Editor und Player; Fonts und Viewport standardisieren |
| Accessibility | Fokus, Tastatur, reduzierte Bewegung, alternative Lesereihenfolge, Touch |
| Performance | Referenzprojekt Q-03/A-10, definierte Hardware, Boardbewegung, Startzeit und Dateigröße |

CI führt `npm ci`, Lint, Typecheck, Unit-/Integrationstests, Build und E2E-Tests aus. Ein kleiner Satz verpflichtender Fixture-Dateien wird im Repository versioniert. Keinen Anspruch auf Browser- oder Standardkonformität erheben, solange Ergebnisse fehlen.

## 9. Architekturentscheidungen

Die folgenden Vorschläge sind **Entwurfsentscheidungen**, nicht nachträglich als bereits validierte ADRs zu behandeln. Nach dem jeweiligen Spike wird eine eigenständige ADR mit Status, Kontext, Entscheidung, Alternativen und Folgen erstellt.

| ADR | Entscheidungsvorschlag | Alternative(n) | Konsequenz / Nachweis |
|---|---|---|---|
| ADR-001 | Statische SPA mit Vue/TS/Vite, MVP ohne Backend | Backend-/Desktop-first | Einfache Verteilung, lokale Speicherlimits berücksichtigen |
| ADR-002 | Engine-unabhängiges versioniertes JSON + Projektarchive | HTML als Quellformat, proprietäres Binärformat | Reproduzierbare Migration und Bearbeitung; Roundtrip testen |
| ADR-003 | Gemeinsamer DOM-Renderer mit eigenen Navigationsstrategien | Reveal.js als Gesamtarchitektur, Canvas-only | Native Scroll-/Boardsteuerung und Zugänglichkeit; Spike mit Modi, ggf. Folienadapter |
| ADR-004 | Eine gebündelte Offline-HTML als primärer Playerexport | Webhost-Pflicht, CDN, nur ZIP | Größere Einzeldatei; file://- und Netzwerk-Offlinetest erforderlich |
| ADR-005 | Versioniertes Designpaket + Snapshot + deklarative Policies | Nur Themes/CSS, zentral live geladene Vorlage | Reproduzierbare Darstellung und prüfbare Vorgaben; Upgrade-Test |
| ADR-006 | IndexedDB + expliziter portabler Download | localStorage-only, serverseitige DB | Lokale Nutzung, Quota-/Wiederherstellungsstrategie |
| ADR-007 | Sichere deklarative Elemente; Arbitrary HTML/JS erst separat isoliert | Direkte HTML-Ausführung | Begrenzter MVP, reduzierte Angriffsfläche |
| ADR-008 | npm Workspaces, pure Kernlogik + UI/Browseradapter | Ein monolithischer Vue-Store | Testbarkeit und klarer Exportplayer, höherer Integrationsaufwand |

Offene Entscheidungen siehe Kapitel 11. Die ADRs müssen bei jeder Änderung auf betroffene Anforderungs-IDs verweisen.

**Umsetzungsstand nach dem vertikalen Schnitt (31.12.2026):** Die tatsächlichen Entscheidungen stehen unter [docs/adr/](../adr/README.md). ADR-001 bis ADR-005 und ADR-008 sind durch Spikes und Tests belegt; ADR-006 (IndexedDB) ist **offen/zurückgestellt**; ADR-007 (Markdown) ist vorläufig. Begründete Abweichungen vom Entwurf:

- Der Design-Snapshot liegt im Dokument statt in einem separaten `design/manifest.json` des Archivs ([ADR-002](../adr/ADR-002-dokumentmodell-und-archiv.md)).
- Es gibt kein Paket `assets`; Signaturprüfung und Hashing leben in `model` (ADR-002, ADR-008).
- Das Paket `examples` hält Beispielprojekt, fiktives Designpaket und Testassets (ADR-008).
- Der Folienmodus nutzt einen eigenen Controller; Reveal.js wird nicht eingesetzt ([ADR-003](../adr/ADR-003-renderer-und-navigation.md)).
- Der Export setzt eine Content-Security-Policy mit Hashes ([ADR-004](../adr/ADR-004-standalone-html-export.md)).

## 10. Qualitätsanforderungen

### 10.1 Qualitätsbaum

```mermaid
flowchart LR
    Q[Qualität]
    Q --> P[Portabilität]
    P --> P1[Offline / file://]
    Q --> I[Integrität]
    I --> I1[Projekt-Roundtrip / Migration]
    Q --> U[Bedienbarkeit]
    U --> U1[Moduswechsel / Tastatur / Touch]
    Q --> D[Designkonsistenz]
    D --> D1[Snapshot / Regeln / Upgrade]
    Q --> S[Sicherheit]
    S --> S1[Unvertrauenswürdiger Import / Export]
    Q --> L[Leistung]
    L --> L1[Board-Pan / Start / Größe]
    Q --> M[Wartbarkeit]
    M --> M1[Getrennte Komponenten / Tests]
```

### 10.2 Qualitätsszenarien

| Szenario | Stimulus / Umgebung | Erwartete Reaktion | Messung |
|---|---|---|---|
| QS-01 | Empfänger startet Export offline, frisches Profil | Vollständige lokale Darstellung, kein externer Request | A-06, Q-01 in Zielbrowsern |
| QS-02 | Nutzer speichert, wechselt Browser und öffnet Projekt | Modell, Medien, Pfad, Layout und Designversion erhalten | A-04, kanonischer Modellvergleich inkl. Assethashes |
| QS-03 | Nutzer zoomt/pannt großes Board und folgt Pfad | Flüssige kontrollierte Bewegung, Rückkehr und keine Inhaltsänderung | Q-03, A-03, A-10 |
| QS-04 | Paketersteller liefert verändertes Design | Alte Präsentation unverändert; Upgrade bewusst und prüfbar | A-08, Screenshot/Tokenvergleich, Undo-Test |
| QS-05 | Angreifer liefert Script in Markdown/JSON bzw. übergroßes Archiv | Skript läuft nicht, Import kontrolliert, bisheriger Entwurf intakt | A-07, Security-Fixtures |
| QS-06 | Nutzer navigiert per Tastatur, reduzierte Bewegung aktiv | Kein Tastaturtrap, direkt erreichbare Modi und Boardpfad | Q-08, A-09 |
| QS-07 | Export enthält regelwidriges Projekt | Blockierender Designfehler, eindeutige Fundstelle | A-05, CD-06 |
| QS-08 | Entwickler fügt deklarativen Elementtyp hinzu | Änderung lokal in Modell/Renderer/Editorintegration, andere Modi unverändert | Paketabhängigkeitstest, Unit/E2E |

## 11. Risiken und technische Schulden

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| Reveal.js bzw. andere Bibliothek kontrolliert globale Eingaben | Scroll/Board-Konflikte, starke Kopplung | Eigenen Playervertrag zuerst beweisen, Bibliotheken nur gezielt einsetzen |
| Geometrie-/Kamerafehler bei Viewportänderung | Falsche Pfadziele, Inhalte außer Sicht | Reine Mathematik, inverse Transformation, Resize-/Touch-Tests |
| Große Boards und zahlreiche Medien | Langsamer Export, Ruckeln, hoher RAM | Limits, Profiling, Lazy-Rendering wo zugänglich, deduplizierte Assets |
| Ungewollte Unterschiede Editor/Export | Layout-/Brandfehler | Gemeinsamer Renderer, eingebettete Fonts und Referenztests |
| Markendesign wächst zum vollständigen Publishing-System | MVP verzögert sich | Deklarative Pakete/kleine Regelmenge zuerst; visueller Paketeditor später |
| Client-Regeln werden als Berechtigung missverstanden | Falsche Sicherheitserwartung | Klarer Hinweis, spätere Signatur-/Freigabearchitektur nur bei Bedarf |
| Import fremder Daten | Script-Injection, Überlastung, Datenverlust | Validierung, Archive-Limits, Sanitisierung, transaktionaler Import, Tests |
| Quota / Bereinigung lokaler Browserdaten | Verlust nicht exportierter Entwürfe | Speicherstatus, Projekt-Download, letzte erfolgreiche Fassung |
| Rechte an Fonts/Logos unklar | Unzulässige Weitergabe | Nachweise/Metadaten, keine ungeprüften institutionellen Beispielassets |
| Starre freie Leinwand auf kleinen Displays | Schlechte Lesbarkeit | Skalierung, zugängliche alternative Lesedarstellung, gezielte Tests |
| Zu viele Pakete / Abhängigkeiten zu Beginn | Überarchitektur | Minimaler vertikaler Schnitt; Pakete erst mit konkreter Verantwortung |

### 11.1 Offene Entscheidungen vor bzw. im ersten Entwicklungsabschnitt

1. Referenzbrowser, Referenzgerät und Messmethode festlegen.
2. Minimalen Player-Bundlepfad unter `file://` inklusive Schriftressourcen belegen. *(Bundlepfad belegt, [ADR-004](../adr/ADR-004-standalone-html-export.md); Schriftressourcen weiter offen.)*
3. Markdown-, ZIP-, Drag/Resize- und Validierungsbibliotheken einschließlich Lizenzen vergleichen; konkrete Versionen pinnen.
4. JSON-Schema und Grenzwerte für Koordinaten, Medien, Archive und Dokumentumfang formalisieren.
5. Definition der sicheren URL-/Assetpolitik und geeigneten CSP für Offline-HTML prüfen.
6. Exakte Corporate-Design-Token, Policy-Typen und Upgrade-Regeln anhand eines fiktiven Beispielpakets validieren; reale institutionelle Regeln erst nach Vorlage der entsprechenden Vorgaben.
7. Entscheiden, ob eigener Foliencontroller ausreichend ist oder ein isolierter Reveal.js-Adapter einen nachweislichen Mehrwert bietet. *(Eigener Controller genügt, [ADR-003](../adr/ADR-003-renderer-und-navigation.md).)*
8. ~~Eigene Softwarelizenz mit Projektverantwortlichem festlegen.~~ **Entschieden: BSD-3-Clause** ([ADR-009](../adr/ADR-009-lizenz.md)).
9. Optionale horizontale Scrollrichtung und aufwendige scrollgetriebene Effekte erst nach MVP-Spikes priorisieren.

## 12. Glossar

| Begriff | Erklärung |
|---|---|
| ADR | Architecture Decision Record, dokumentierte Architekturentscheidung |
| Asset | Lokales Medium wie Bild oder Schrift |
| Board | Zweidimensionale Welt zur freien räumlichen Navigation |
| Kamera | Virtueller Ausschnitt mit Mittelpunkt und Zoomfaktor |
| CD / Designpaket | Corporate Design; übertragbare Marken- und Gestaltungsdefinition |
| Design-Token | Semantisch benannter wiederverwendbarer Gestaltungswert |
| Design-Snapshot | Im Projekt fixierter Stand des vollständigen verwendeten Designpakets |
| Fokuspunkte / Pfad | Gespeicherte Kameraansichten und deren geführte Abfolge |
| Manifest | Versionierte strukturierte Metadaten eines Dokuments oder Pakets |
| Player | Kleine, vom Editor unabhängige Wiedergabelaufzeit |
| Policy | Deklarative zulassungs-, warn- oder blockierungsbezogene Designregel |
| Szene | Inhaltseinheit mit Elementen in logischer Geometrie |
| Scrollytelling | Erzählung, die sich durch kontinuierliches Scrollen entfaltet |
| Section / Abschnitt | Gruppe von Szenen mit spezifischem Navigationsmodus |
| Timeline | Zeitlich bzw. explizit geordnete Abfolge von Ereignissen |
| Viewport | Sichtbarer Darstellungsbereich des Browsers |
| Vertikaler Schnitt | Kleiner, end-to-end implementierter Produktfluss, der Architekturannahmen überprüft |
