import type { Navigation, Scene, Size } from "@pps/model";
import type { RenderContext } from "@pps/renderer";
import type { BoardNavState } from "./board-nav";
import type { PlayerAction } from "./keys";

export type NavigationResult = "moved" | "at-boundary" | "not-applicable";

/** Temporärer Playerzustand der Navigation; nie Teil des Dokuments. */
export type NavigationViewState =
  | { kind: "slides"; index: number }
  | { kind: "scroll"; index: number; fraction: number }
  | { kind: "board"; nav: BoardNavState; linear: boolean };

export interface ControllerContext {
  doc: Document;
  win: Window;
  render: RenderContext;
  size: Size;
  /** Titel der Präsentation (für Regionsbeschriftungen). */
  title: string;
  scenes: ReadonlyMap<string, Scene>;
  isReducedMotion(): boolean;
  /** Meldet geänderten Status/Fokus an die Hülle. */
  notify(): void;
}

export interface NavigationController {
  mount(host: HTMLElement, restore: NavigationViewState | undefined): void;
  next(): NavigationResult;
  previous(): NavigationResult;
  /** Weitere modusspezifische Aktionen; `true`, wenn behandelt. */
  handle(action: PlayerAction): boolean;
  snapshot(): NavigationViewState;
  status(): string;
  dispose(): void;
}

export type ControllerFactory<S extends Navigation> = (ctx: ControllerContext, nav: S) => NavigationController;
