import type { Size } from "@pps/model";
import type { BoardSection } from "@pps/model";
import {
  cameraFromFocus,
  clampCamera,
  fitToBounds,
  panByScreen,
  placementBounds,
  zoomAt,
  type Bounds,
  type Camera,
  type Point,
} from "./camera";

/**
 * Navigationszustand eines Boards: geführter Pfad und freie Exploration getrennt (B-05).
 * Reine Funktionen auf unveränderlichen Zuständen; kein DOM, kein Dokumentzugriff.
 */
export interface BoardNavState {
  camera: Camera;
  mode: "guided" | "free";
  /** Zuletzt erreichter Pfadpunkt; bleibt bei freier Exploration erhalten. */
  pathIndex: number;
}

export type BoardMoveResult =
  | { moved: true; state: BoardNavState }
  | { moved: false; state: BoardNavState; reason: "at-section-boundary" | "empty-path" };

export interface BoardContext {
  section: BoardSection;
  reference: Size;
}

function focusCamera(ctx: BoardContext, pathIndex: number): Camera | undefined {
  const id = ctx.section.path[pathIndex];
  const focus = ctx.section.focusPoints.find((f) => f.id === id);
  return focus ? cameraFromFocus(focus) : undefined;
}

export function worldBounds(ctx: BoardContext, margin = 2000): Bounds {
  const b = placementBounds(ctx.section.placements, ctx.reference) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  return { minX: b.minX - margin, minY: b.minY - margin, maxX: b.maxX + margin, maxY: b.maxY + margin };
}

export function initialBoardState(ctx: BoardContext, viewport: Size): BoardNavState {
  const camera =
    focusCamera(ctx, 0) ??
    overviewCamera(ctx, viewport);
  return { camera, mode: "guided", pathIndex: 0 };
}

export function overviewCamera(ctx: BoardContext, viewport: Size): Camera {
  const b = placementBounds(ctx.section.placements, ctx.reference);
  return b ? fitToBounds(b, viewport, ctx.reference) : { cx: ctx.reference.width / 2, cy: ctx.reference.height / 2, z: 1 };
}

/** Wechselt zu einem Pfadpunkt und kehrt in den geführten Modus zurück. */
export function goToPathIndex(ctx: BoardContext, state: BoardNavState, index: number): BoardMoveResult {
  const camera = focusCamera(ctx, index);
  if (!camera) return { moved: false, state, reason: "empty-path" };
  return { moved: true, state: { camera, mode: "guided", pathIndex: index } };
}

/**
 * „Weiter“. Aus freier Exploration führt es zum nächsten Pfadpunkt hinter dem zuletzt erreichten.
 * Am Pfadende wird der Abschnittsrand gemeldet; ein Wechsel erfolgt nur durch den Koordinator.
 */
export function nextPathPoint(ctx: BoardContext, state: BoardNavState): BoardMoveResult {
  if (ctx.section.path.length === 0) return { moved: false, state, reason: "empty-path" };
  const target = state.pathIndex + 1;
  if (target >= ctx.section.path.length) return { moved: false, state, reason: "at-section-boundary" };
  return goToPathIndex(ctx, state, target);
}

export function previousPathPoint(ctx: BoardContext, state: BoardNavState): BoardMoveResult {
  if (ctx.section.path.length === 0) return { moved: false, state, reason: "empty-path" };
  // Aus freier Exploration: erst zurück zum zuletzt erreichten Punkt, dann weiter rückwärts.
  if (state.mode === "free") return goToPathIndex(ctx, state, state.pathIndex);
  const target = state.pathIndex - 1;
  if (target < 0) return { moved: false, state, reason: "at-section-boundary" };
  return goToPathIndex(ctx, state, target);
}

/** „Zum Pfad“: letzter erreichter Pfadpunkt (B-05). */
export function returnToPath(ctx: BoardContext, state: BoardNavState): BoardMoveResult {
  return goToPathIndex(ctx, state, state.pathIndex);
}

export function showOverview(ctx: BoardContext, state: BoardNavState, viewport: Size): BoardNavState {
  return { ...state, camera: overviewCamera(ctx, viewport), mode: "free" };
}

export function panFree(ctx: BoardContext, state: BoardNavState, viewport: Size, dx: number, dy: number): BoardNavState {
  const camera = clampCamera(panByScreen(state.camera, viewport, ctx.reference, dx, dy), worldBounds(ctx));
  return { ...state, camera, mode: "free" };
}

export function zoomFree(
  ctx: BoardContext,
  state: BoardNavState,
  viewport: Size,
  anchor: Point,
  factor: number,
): BoardNavState {
  const camera = clampCamera(zoomAt(state.camera, viewport, ctx.reference, anchor, factor), worldBounds(ctx));
  return { ...state, camera, mode: "free" };
}

/** Pfadpunkt, dessen Kamera dem aktuellen Zustand am nächsten ist – Basis der Orientierungsanzeige. */
export function isAtPathPoint(ctx: BoardContext, state: BoardNavState): boolean {
  return state.mode === "guided" && ctx.section.path.length > 0;
}
