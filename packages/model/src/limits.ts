/** Grenzwerte für Laufzeitvalidierung (Q-05). Vorschläge, in ADR-002 begründet. */
export const LIMITS = {
  maxScenes: 500,
  maxSections: 100,
  maxElementsPerScene: 200,
  maxInstancesPerSection: 500,
  maxPlacements: 500,
  maxFocusPoints: 200,
  maxStations: 200,
  maxAssets: 500,
  maxTemplates: 50,
  maxTokens: 200,
  maxTitleLength: 200,
  maxTextLength: 100_000,
  maxDescriptionLength: 2_000,
  maxIdLength: 64,
  /** Szenengröße in logischen Einheiten. */
  minSceneSize: 100,
  maxSceneSize: 10_000,
  /** Elementkoordinaten innerhalb einer Szene. */
  maxElementCoordinate: 100_000,
  maxElementSize: 100_000,
  /** Weltkoordinaten des Boards: groß, aber begrenzt. */
  maxWorldCoordinate: 1_000_000,
  minScale: 0.01,
  maxScale: 100,
  minZoomFactor: 0.05,
  maxZoomFactor: 50,
  maxZIndex: 1000,
  /** Archiv (Vorschlag aus arc42 §8.6). */
  maxArchiveBytes: 100 * 1024 * 1024,
  maxUnpackedBytes: 200 * 1024 * 1024,
  maxArchiveEntries: 1000,
  maxAssetBytes: 30 * 1024 * 1024,
} as const;
