import type { Section, Scene, Size } from "@pps/model";
import type { RenderContext } from "@pps/renderer";
import type { BoardNavState } from "./board-nav";
import type { PlayerAction } from "./keys";

export type NavigationResult = "moved" | "at-section-boundary" | "not-applicable";

/** Temporärer Playerzustand je Abschnitt (N-04); nie Teil des Dokuments. */
export type SectionViewState =
  | { kind: "slides"; index: number }
  | { kind: "scroll"; index: number; fraction: number }
  | { kind: "board"; nav: BoardNavState; linear: boolean };

export interface ControllerContext {
  doc: Document;
  win: Window;
  render: RenderContext;
  size: Size;
  scenes: ReadonlyMap<string, Scene>;
  isReducedMotion(): boolean;
  /** Meldet geänderten Status/Fokus an die Hülle. */
  notify(): void;
}

export interface SectionController {
  mount(host: HTMLElement, restore: SectionViewState | undefined): void;
  next(): NavigationResult;
  previous(): NavigationResult;
  /** Weitere abschnittsspezifische Aktionen; `true`, wenn behandelt. */
  handle(action: PlayerAction): boolean;
  snapshot(): SectionViewState;
  status(): string;
  dispose(): void;
}

export type ControllerFactory<S extends Section> = (ctx: ControllerContext, section: S) => SectionController;
