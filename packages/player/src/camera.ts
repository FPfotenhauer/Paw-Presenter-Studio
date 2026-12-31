import type { BoardPlacement, FocusPoint, Size } from "@pps/model";

/**
 * Reine Kameramathematik des Boards (arc42 §8.3, ADR-010). Keine DOM-Abhängigkeit.
 * Die Kamera speichert Mittelpunkt in Welteinheiten und einen Zoomfaktor relativ zum Basisfit.
 */
export interface Camera {
  cx: number;
  cy: number;
  /** Zoomfaktor relativ zum Basisfit, > 0. */
  z: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const ZOOM_LIMITS = { min: 0.05, max: 20 } as const;
export const WORLD_LIMIT = 1_000_000;

export interface ZoomLimits {
  min: number;
  max: number;
}

/** Basisskalierung: logische Referenzgröße passt in den Viewport. */
export function baseScale(viewport: Size, reference: Size): number {
  return Math.min(viewport.width / reference.width, viewport.height / reference.height);
}

export function effectiveScale(viewport: Size, reference: Size, camera: Camera): number {
  return baseScale(viewport, reference) * camera.z;
}

export function worldToScreen(p: Point, viewport: Size, reference: Size, camera: Camera): Point {
  const s = effectiveScale(viewport, reference, camera);
  return { x: (p.x - camera.cx) * s + viewport.width / 2, y: (p.y - camera.cy) * s + viewport.height / 2 };
}

export function screenToWorld(p: Point, viewport: Size, reference: Size, camera: Camera): Point {
  const s = effectiveScale(viewport, reference, camera);
  return { x: (p.x - viewport.width / 2) / s + camera.cx, y: (p.y - viewport.height / 2) / s + camera.cy };
}

export function clampZoom(z: number, limits: ZoomLimits = ZOOM_LIMITS): number {
  if (!Number.isFinite(z)) return 1;
  return Math.min(limits.max, Math.max(limits.min, z));
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Begrenzt Zoom und hält den Mittelpunkt innerhalb der (optional erweiterten) Weltgrenzen. */
export function clampCamera(camera: Camera, world: Bounds | undefined, limits: ZoomLimits = ZOOM_LIMITS): Camera {
  const z = clampZoom(camera.z, limits);
  const b = world ?? { minX: -WORLD_LIMIT, minY: -WORLD_LIMIT, maxX: WORLD_LIMIT, maxY: WORLD_LIMIT };
  return { cx: clamp(camera.cx, b.minX, b.maxX), cy: clamp(camera.cy, b.minY, b.maxY), z };
}

/** Verschiebt die Ansicht um Bildschirmpixel; der Inhalt bewegt sich mit dem Zeiger. */
export function panByScreen(camera: Camera, viewport: Size, reference: Size, dx: number, dy: number): Camera {
  const s = effectiveScale(viewport, reference, camera);
  return { cx: camera.cx - dx / s, cy: camera.cy - dy / s, z: camera.z };
}

/**
 * Zoomt um einen Bildschirmpunkt; der Weltpunkt unter dem Anker bleibt exakt stehen,
 * sofern der Zoom nicht an eine Grenze stößt.
 */
export function zoomAt(
  camera: Camera,
  viewport: Size,
  reference: Size,
  anchor: Point,
  factor: number,
  limits: ZoomLimits = ZOOM_LIMITS,
): Camera {
  const z = clampZoom(camera.z * factor, limits);
  const world = screenToWorld(anchor, viewport, reference, camera);
  const s = baseScale(viewport, reference) * z;
  return {
    cx: world.x - (anchor.x - viewport.width / 2) / s,
    cy: world.y - (anchor.y - viewport.height / 2) / s,
    z,
  };
}

/** Umschließendes Rechteck aller Platzierungen in Weltkoordinaten. */
export function placementBounds(placements: readonly BoardPlacement[], reference: Size): Bounds | undefined {
  if (placements.length === 0) return undefined;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of placements) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x + reference.width * p.scale);
    maxY = Math.max(maxY, p.y + reference.height * p.scale);
  }
  return { minX, minY, maxX, maxY };
}

/** Übersichtskamera („Fit-to-content“) mit Randabstand in Welteinheiten (B-03). */
export function fitToBounds(
  bounds: Bounds,
  viewport: Size,
  reference: Size,
  margin = 80,
  limits: ZoomLimits = ZOOM_LIMITS,
): Camera {
  const w = bounds.maxX - bounds.minX + margin * 2;
  const h = bounds.maxY - bounds.minY + margin * 2;
  const needed = Math.min(viewport.width / w, viewport.height / h);
  return {
    cx: (bounds.minX + bounds.maxX) / 2,
    cy: (bounds.minY + bounds.maxY) / 2,
    z: clampZoom(needed / baseScale(viewport, reference), limits),
  };
}

export function cameraFromFocus(f: FocusPoint): Camera {
  return { cx: f.centerX, cy: f.centerY, z: f.zoomFactor };
}

/** CSS-Translation und Skalierung des Welt-Containers (transform-origin 0 0). */
export function worldTransform(viewport: Size, reference: Size, camera: Camera): { tx: number; ty: number; scale: number } {
  const scale = effectiveScale(viewport, reference, camera);
  return { tx: viewport.width / 2 - camera.cx * scale, ty: viewport.height / 2 - camera.cy * scale, scale };
}
