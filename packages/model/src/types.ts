/**
 * Versioniertes Dokumentmodell (schemaVersion 1).
 * Reine Typen, unabhängig von DOM, Vue und Speicherung. Siehe ADR-002.
 */

export type Id = string;

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

export type NavigationMode = "slides" | "scroll" | "board";
export type Severity = "info" | "warning" | "error";

// ---------------------------------------------------------------- Assets

export const ALLOWED_IMAGE_MIMES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export type ImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

export interface AssetDescriptor {
  id: Id;
  name: string;
  mime: ImageMime;
  /** Größe in Bytes. */
  size: number;
  /** SHA-256 als Hex (64 Zeichen). */
  sha256: string;
  /** Herkunfts-/Lizenzhinweis (CD-10). Ersetzt keine rechtliche Prüfung. */
  rightsNote?: string;
  /** `false` markiert eine Ressource als nicht exportierbar (CD-10). */
  exportAllowed?: boolean;
}

// ---------------------------------------------------------------- Elemente

export interface TextStyle {
  /** Schlüssel in `DesignPack.textRoles`. */
  textRole: string;
  /** Optionale Überschreibung: Schlüssel eines Farb-Tokens im Snapshot. */
  colorToken?: string;
}

interface ElementBase {
  id: Id;
  rect: Rect;
  zIndex: number;
  /** Gemeinsame Gruppe (flach, ohne Verschachtelung); Mitglieder werden gemeinsam gewählt und bewegt. */
  groupId?: Id;
  /** Drehung um die Mitte des Rechtecks in Grad im Uhrzeigersinn, 0 ≤ Wert < 360; fehlt sie, ist das Element nicht gedreht. */
  rotation?: number;
}

export interface TextElement extends ElementBase {
  type: "text";
  content: string;
  style: TextStyle;
}

export interface MarkdownElement extends ElementBase {
  type: "markdown";
  source: string;
  style: TextStyle;
}

export interface ImageElement extends ElementBase {
  type: "image";
  assetId: Id;
  /** Pflicht, außer bei `decorative`. */
  alt: string;
  decorative?: boolean;
  fit: "contain" | "cover";
}

/** Grundformen; Farben sind Token-Referenzen auf den Design-Snapshot (keine freien Farbwerte). */
export const SHAPE_KINDS = ["rectangle", "roundedRectangle", "ellipse", "triangle", "line", "arrow"] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];

export interface ShapeElement extends ElementBase {
  type: "shape";
  shape: ShapeKind;
  /** Farb-Token der Füllung; fehlt es, ist die Form ungefüllt. Linien und Pfeile nutzen nur die Kontur. */
  fillToken?: string;
  /** Farb-Token der Kontur; fehlt es, gibt es keine Kontur (Linien/Pfeile brauchen eine). */
  strokeToken?: string;
  strokeWidth: number;
  /** Textalternative; fehlt sie, gilt die Form als dekorativ und wird für Screenreader ausgeblendet. */
  alt?: string;
}

export type SceneElement = TextElement | MarkdownElement | ImageElement | ShapeElement;
export type SceneElementType = SceneElement["type"];

/** Muster generierter Hintergrundbilder (deklarativ, ohne Bilddatei; ADR-014 Nachtrag, ADR-015). */
export const BACKDROP_KINDS = ["dots", "grid", "lines", "waves", "gradient", "timeline"] as const;
export type BackdropKind = (typeof BACKDROP_KINDS)[number];
export const BACKDROP_DIRECTIONS = ["horizontal", "vertical", "diagonal"] as const;
export type BackdropDirection = (typeof BACKDROP_DIRECTIONS)[number];

/**
 * Dezentes, generiertes Hintergrundbild über der Hintergrundfarbe.
 * `color` ist ein `color.*`-Token des Design-Snapshots oder ein Farbwert `#RRGGBB`.
 */
export interface Backdrop {
  kind: BackdropKind;
  color: string;
  /** Deckkraft des Musters, 0,02–0,6. */
  opacity: number;
  /** Rastergröße bzw. Wellenlänge in Welteinheiten, 16–400. */
  size: number;
  /** Ausrichtung für Linien, Verlauf und Zeitleiste; fehlt sie, gilt ein sinnvoller Standard des Musters. */
  direction?: BackdropDirection;
}

export const BACKDROP_LIMITS = { minOpacity: 0.02, maxOpacity: 0.6, minSize: 16, maxSize: 400 } as const;

export interface Scene {
  id: Id;
  title: string;
  /** Referenz auf `DesignPack.templates[].id`. */
  layoutRef?: Id;
  background?: { token: string };
  /** Generiertes Hintergrundbild dieser Szene; überschreibt das der Präsentation. */
  backdrop?: Backdrop;
  elements: SceneElement[];
  /** Zugängliche Lesereihenfolge: Permutation aller Element-IDs (getrennt von zIndex). */
  readingOrder: Id[];
}

// ---------------------------------------------------------------- Abschnitte

export interface SceneInstance {
  id: Id;
  sceneId: Id;
}

export interface TimelineStation {
  id: Id;
  label: string;
  /** Optionaler Anzeigewert, z. B. „1969“. Reihenfolge ergibt sich nicht aus dem Datum. */
  date?: string;
  instanceId: Id;
}

export interface BoardPlacement {
  id: Id;
  sceneId: Id;
  /** Linke obere Ecke in Welteinheiten. */
  x: number;
  y: number;
  scale: number;
}

export interface FocusPoint {
  id: Id;
  label: string;
  centerX: number;
  centerY: number;
  /** Relativ zum viewportabhängigen Basisfit der logischen Szenengröße. */
  zoomFactor: number;
}

export interface SlidesNavigation {
  mode: "slides";
  instances: SceneInstance[];
}

export interface ScrollNavigation {
  mode: "scroll";
  axis: "vertical";
  instances: SceneInstance[];
  timeline?: { stations: TimelineStation[] };
  /** Hintergrundbild der Scroll-Seite hinter und zwischen den Szenen. */
  backdrop?: Backdrop;
}

export interface BoardNavigation {
  mode: "board";
  placements: BoardPlacement[];
  focusPoints: FocusPoint[];
  /** Geordnete FocusPoint-IDs. Nie aus Koordinaten abgeleitet. */
  path: Id[];
  /** Hintergrundbild der Boardfläche hinter den Szenen (in Weltkoordinaten, schwenkt und zoomt mit). */
  backdrop?: Backdrop;
}

/** Wie die Szenen der Präsentation durchlaufen werden: Reihenfolge, Timeline bzw. räumliche Anordnung (ADR-012). */
export type Navigation = SlidesNavigation | ScrollNavigation | BoardNavigation;

// ---------------------------------------------------------------- Design

export type TokenValue = string | number;

export interface TextRoleDef {
  /** Semantisches HTML-Element für die Darstellung. */
  tag: "h1" | "h2" | "h3" | "p";
  fontToken: string;
  sizeToken: string;
  colorToken: string;
  weight: number;
  lineHeight: number;
}

export interface FixedImageElement {
  id: Id;
  type: "image";
  assetId: Id;
  alt: string;
  rect: Rect;
}

export interface FixedTextElement {
  id: Id;
  type: "text";
  content: string;
  textRole: string;
  rect: Rect;
}

export type FixedElement = FixedImageElement | FixedTextElement;

export interface TemplateSlot {
  id: Id;
  type: "text" | "markdown";
  textRole: string;
  rect: Rect;
  placeholder: string;
}

export interface ClearZone {
  id: Id;
  rect: Rect;
}

export interface LayoutTemplate {
  id: Id;
  name: string;
  /** Navigationsmodi, für die die Vorlage Pflichtgestaltung definiert (CD-09). */
  modes: NavigationMode[];
  fixedElements: FixedElement[];
  slots: TemplateSlot[];
  clearZones: ClearZone[];
}

export interface RequiredFixedElementPolicy {
  id: Id;
  type: "requiredFixedElement";
  elementId: Id;
  severity: Severity;
}

export interface ProtectedZonePolicy {
  id: Id;
  type: "protectedZone";
  zoneId: Id;
  templateIds: Id[];
  severity: Severity;
}

export type Policy = RequiredFixedElementPolicy | ProtectedZonePolicy;

export interface DesignPack {
  schemaVersion: 1;
  id: Id;
  name: string;
  /** SemVer der inhaltlichen Paketfassung (getrennt von `schemaVersion`). */
  version: string;
  tokens: Record<string, TokenValue>;
  textRoles: Record<string, TextRoleDef>;
  assets: AssetDescriptor[];
  templates: LayoutTemplate[];
  policies: Policy[];
}

export interface DesignSnapshot {
  /** Vollständige, fixierte Paketfassung. Änderungen nur über explizites Upgrade (CD-07). */
  pack: DesignPack;
}

// ---------------------------------------------------------------- Dokument

export const CURRENT_SCHEMA_VERSION = 1 as const;

export interface PresentationDocument {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  id: Id;
  title: string;
  description?: string;
  size: Size;
  designSnapshot: DesignSnapshot;
  scenes: Scene[];
  /** Standard-Hintergrund (Farb-Token) für Szenen ohne eigenen Hintergrund. */
  background?: { token: string };
  /** Standard-Hintergrundbild für Szenen ohne eigenes. */
  backdrop?: Backdrop;
  navigation: Navigation;
  /** Projektassets. Assets des Designpakets stehen in `designSnapshot.pack.assets`. */
  assets: AssetDescriptor[];
}

// ---------------------------------------------------------------- Diagnosen

export interface Diagnostic {
  /** Stabiler Code, zugleich Schlüssel der Nutzermeldung (i18n). */
  code: string;
  severity: Severity;
  /** JSON-Pfad der Fundstelle, z. B. `scenes[2].elements[0].rect.x`. */
  path: string;
  params?: Record<string, string | number>;
  sceneId?: Id;
  ruleId?: Id;
}

export type Result<T> =
  | { ok: true; value: T; diagnostics: Diagnostic[] }
  | { ok: false; diagnostics: Diagnostic[] };

// ---------------------------------------------------------------- Playerdaten

export const PLAYER_DATA_VERSION = 1 as const;

/**
 * Aus dem Autorendokument abgeleitete, eigenständig versionierte Daten für den Player.
 * Enthält keine Policies, Rechtehinweise oder sonstige Autorenmetadaten.
 */
export interface PlayerData {
  playerDataVersion: typeof PLAYER_DATA_VERSION;
  document: PresentationDocument;
  /** Asset-ID → data:-URL. */
  assetUrls: Record<Id, string>;
}

/** Binärdaten der Assets nach ID (Projekt- und Designassets); getrennt vom JSON-Dokument. */
export type AssetStore = Map<Id, Uint8Array>;
