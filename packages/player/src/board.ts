import type { BoardNavigation, Size } from "@pps/model";
import { createSceneFrame, renderScene } from "@pps/renderer";
import {
  initialBoardState,
  nextPathPoint,
  previousPathPoint,
  goToPathIndex,
  panFree,
  returnToPath,
  showOverview,
  zoomFree,
  type BoardContext,
  type BoardMoveResult,
  type BoardNavState,
} from "./board-nav";
import { applyBackdropStyle } from "@pps/design";
import { worldTransform } from "./camera";

/** Halbe Kantenlänge der Hintergrundfläche des Boards in Welteinheiten (deckt den gültigen Koordinatenbereich ab). */
const BACKDROP_EXTENT = 50000;
import type { ControllerContext, NavigationResult, NavigationController, NavigationViewState } from "./controller";
import type { PlayerAction } from "./keys";
import { t } from "./messages";

const PAN_STEP = 0.15;
const ZOOM_STEP = 1.25;
const DRAG_THRESHOLD = 4;

export function createBoardController(ctx: ControllerContext, nav: BoardNavigation): NavigationController {
  const boardCtx: BoardContext = { nav, reference: ctx.size };
  let host: HTMLElement | undefined;
  let board: HTMLElement | undefined;
  let world: HTMLElement | undefined;
  let linear: HTMLElement | undefined;
  let relayoutLinear: (() => void) | undefined;
  let controls: HTMLElement | undefined;
  let toggle: HTMLButtonElement | undefined;
  const cameraButtons: HTMLButtonElement[] = [];
  let observer: ResizeObserver | undefined;
  let viewport: Size = { width: 1280, height: 720 };
  let state: BoardNavState = initialBoardState(boardCtx, viewport);
  let linearMode = false;
  let initialPending = true;
  const cleanups: (() => void)[] = [];

  function apply(animate: boolean): void {
    if (!world) return;
    const { tx, ty, scale } = worldTransform(viewport, ctx.size, state.camera);
    world.style.transition = animate && !ctx.isReducedMotion() ? "transform 450ms ease-in-out" : "none";
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    world.setAttribute("data-camera", `${state.camera.cx.toFixed(2)},${state.camera.cy.toFixed(2)},${state.camera.z.toFixed(4)}`);
    board?.setAttribute("data-nav-mode", state.mode);
    board?.setAttribute("data-path-index", String(state.pathIndex));
    ctx.notify();
  }

  function set(next: BoardNavState, animate: boolean): void {
    state = next;
    apply(animate);
  }

  function move(result: BoardMoveResult): NavigationResult {
    if (!result.moved) return result.reason === "at-boundary" ? "at-boundary" : "not-applicable";
    set(result.state, true);
    return "moved";
  }

  function measure(): void {
    if (!board) return;
    const w = board.clientWidth;
    const h = board.clientHeight;
    if (w > 0 && h > 0) viewport = { width: w, height: h };
  }

  function button(label: string, onClick: () => void): HTMLButtonElement {
    const b = ctx.doc.createElement("button");
    b.setAttribute("type", "button");
    b.classList.add("pps-btn");
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function center(): { x: number; y: number } {
    return { x: viewport.width / 2, y: viewport.height / 2 };
  }

  function buildLinear(): { el: HTMLElement; relayout: () => void } {
    const el = ctx.doc.createElement("div");
    el.classList.add("pps-linear");
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", t("player.linearRegion"));
    const col = ctx.doc.createElement("div");
    col.classList.add("pps-column");
    const frames = [] as ReturnType<typeof createSceneFrame>[];
    for (const placement of nav.placements) {
      const scene = ctx.scenes.get(placement.sceneId);
      if (!scene) continue;
      const item = ctx.doc.createElement("div");
      item.classList.add("pps-item");
      const frame = createSceneFrame(ctx.doc, renderScene(ctx.render, scene), ctx.size, 0.5);
      item.appendChild(frame.el);
      col.appendChild(item);
      frames.push(frame);
    }
    el.appendChild(col);
    el.addEventListener("scroll", () => ctx.notify(), { passive: true });
    const relayout = (): void => {
      const width = Math.min(el.clientWidth - 32, 1280);
      if (width <= 0) return;
      col.style.width = `${width + 32}px`;
      for (const f of frames) f.setScale(width / ctx.size.width);
    };
    return { el, relayout };
  }

  function setLinear(on: boolean): void {
    if (!host || !board) return;
    linearMode = on;
    if (on) {
      const built = buildLinear();
      linear = built.el;
      relayoutLinear = built.relayout;
      board.style.display = "none";
      host.appendChild(linear);
      relayoutLinear();
      linear.focus();
    } else {
      linear?.remove();
      linear = undefined;
      relayoutLinear = undefined;
      board.style.display = "";
      measure();
      apply(false);
      board.focus();
    }
    if (toggle) toggle.textContent = on ? t("player.boardSpatial") : t("player.boardLinear");
    for (const b of cameraButtons) b.hidden = on;
    ctx.notify();
  }

  function installPointer(el: HTMLElement): void {
    const pointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let moved = 0;
    let lastPinch: number | undefined;

    const down = (e: PointerEvent): void => {
      if ((e.target as Element | null)?.closest(".pps-board-controls")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      lastPinch = undefined;
    };
    const moveH = (e: PointerEvent): void => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved += Math.abs(dx) + Math.abs(dy);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        if (!a || !b) return;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch !== undefined && lastPinch > 0) {
          const rect = el.getBoundingClientRect();
          const anchor = { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top };
          set(zoomFree(boardCtx, state, viewport, anchor, dist / lastPinch), false);
        }
        lastPinch = dist;
        return;
      }
      if (!dragging && moved >= DRAG_THRESHOLD) {
        dragging = true;
        el.setAttribute("data-dragging", "true");
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* Capture ist optional (z. B. synthetische Ereignisse) */
        }
      }
      if (dragging) set(panFree(boardCtx, state, viewport, dx, dy), false);
    };
    const up = (e: PointerEvent): void => {
      pointers.delete(e.pointerId);
      lastPinch = undefined;
      if (pointers.size === 0) {
        dragging = false;
        el.removeAttribute("data-dragging");
      }
    };
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.0015);
      set(zoomFree(boardCtx, state, viewport, { x: e.clientX - rect.left, y: e.clientY - rect.top }, factor), false);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", moveH);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    cleanups.push(() => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", moveH);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    });
  }

  return {
    mount(el, restore) {
      host = el;
      board = ctx.doc.createElement("div");
      board.classList.add("pps-board");
      board.setAttribute("tabindex", "0");
      board.setAttribute("role", "region");
      board.setAttribute("aria-label", `${ctx.title} – ${t("player.boardRegion")}`);
      board.setAttribute("data-navigation-mode", "board");
      world = ctx.doc.createElement("div");
      world.classList.add("pps-world");
      if (nav.backdrop) {
        // Hintergrundbild der Boardfläche: große Fläche in Weltkoordinaten, Musterursprung im Weltnullpunkt.
        const layer = ctx.doc.createElement("div");
        layer.classList.add("pps-backdrop");
        layer.setAttribute("aria-hidden", "true");
        layer.style.cssText = `position:absolute;left:-${BACKDROP_EXTENT}px;top:-${BACKDROP_EXTENT}px;width:${BACKDROP_EXTENT * 2}px;height:${BACKDROP_EXTENT * 2}px;pointer-events:none`;
        applyBackdropStyle(layer.style, ctx.render.design, nav.backdrop, { position: `${BACKDROP_EXTENT}px ${BACKDROP_EXTENT}px` });
        world.appendChild(layer);
      }
      for (const p of nav.placements) {
        const scene = ctx.scenes.get(p.sceneId);
        if (!scene) continue;
        const wrap = ctx.doc.createElement("div");
        wrap.classList.add("pps-placement");
        wrap.setAttribute("data-placement-id", p.id);
        wrap.style.left = `${p.x}px`;
        wrap.style.top = `${p.y}px`;
        wrap.style.width = `${ctx.size.width}px`;
        wrap.style.height = `${ctx.size.height}px`;
        wrap.style.transform = `scale(${p.scale})`;
        wrap.appendChild(renderScene(ctx.render, scene));
        world.appendChild(wrap);
      }
      board.appendChild(world);

      controls = ctx.doc.createElement("div");
      controls.classList.add("pps-board-controls");
      controls.setAttribute("role", "toolbar");
      controls.setAttribute("aria-label", t("player.boardControls"));
      const camera = (label: string, onClick: () => void, aria?: string): void => {
        const b = button(label, onClick);
        if (aria) b.setAttribute("aria-label", aria);
        cameraButtons.push(b);
        controls?.appendChild(b);
      };
      camera(t("player.boardReturn"), () => move(returnToPath(boardCtx, state)));
      camera(t("player.boardOverview"), () => set(showOverview(boardCtx, state, viewport), true));
      camera("−", () => set(zoomFree(boardCtx, state, viewport, center(), 1 / ZOOM_STEP), true), t("player.boardZoomOut"));
      camera("+", () => set(zoomFree(boardCtx, state, viewport, center(), ZOOM_STEP), true), t("player.boardZoomIn"));
      // Die Steuerung liegt neben dem Board, damit der Wechsel zurück aus der linearen Ansicht immer erreichbar bleibt.
      toggle = button(t("player.boardLinear"), () => setLinear(!linearMode));
      controls.appendChild(toggle);
      host.appendChild(board);
      host.appendChild(controls);

      measure();
      state = restore?.kind === "board" ? restore.nav : initialBoardState(boardCtx, viewport);
      initialPending = !(restore?.kind === "board");
      apply(false);
      installPointer(board);
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => {
          const before = viewport;
          measure();
          // Erster gültiger Messwert: Startkamera mit den echten Maßen neu bestimmen.
          if (initialPending && before.width !== viewport.width) {
            state = initialBoardState(boardCtx, viewport);
            initialPending = false;
          }
          apply(false);
          relayoutLinear?.();
        });
        observer.observe(board);
      }
      if (restore?.kind === "board" && restore.linear) setLinear(true);
    },
    next: () => move(nextPathPoint(boardCtx, state)),
    previous: () => move(previousPathPoint(boardCtx, state)),
    handle(action: PlayerAction) {
      if (linearMode) return false;
      const stepX = viewport.width * PAN_STEP;
      const stepY = viewport.height * PAN_STEP;
      switch (action) {
        case "first":
          move(goToPathIndex(boardCtx, state, 0));
          return true;
        case "last":
          move(goToPathIndex(boardCtx, state, nav.path.length - 1));
          return true;
        case "pan-left":
          set(panFree(boardCtx, state, viewport, stepX, 0), false);
          return true;
        case "pan-right":
          set(panFree(boardCtx, state, viewport, -stepX, 0), false);
          return true;
        case "pan-up":
          set(panFree(boardCtx, state, viewport, 0, stepY), false);
          return true;
        case "pan-down":
          set(panFree(boardCtx, state, viewport, 0, -stepY), false);
          return true;
        case "zoom-in":
          set(zoomFree(boardCtx, state, viewport, center(), ZOOM_STEP), false);
          return true;
        case "zoom-out":
          set(zoomFree(boardCtx, state, viewport, center(), 1 / ZOOM_STEP), false);
          return true;
        case "overview":
          set(showOverview(boardCtx, state, viewport), true);
          return true;
        case "return-to-path":
          move(returnToPath(boardCtx, state));
          return true;
        default:
          return false;
      }
    },
    snapshot: (): NavigationViewState => ({ kind: "board", nav: state, linear: linearMode }),
    status() {
      const total = nav.path.length;
      if (total === 0) return t("player.emptyPresentation");
      if (state.mode === "free") return t("player.boardFree", { index: state.pathIndex + 1, total });
      const label = nav.focusPoints.find((f) => f.id === nav.path[state.pathIndex])?.label ?? "";
      return t("player.boardStatus", { index: state.pathIndex + 1, total, label });
    },
    dispose() {
      observer?.disconnect();
      for (const c of cleanups) c();
      cleanups.length = 0;
      linear?.remove();
      board?.remove();
      controls?.remove();
      cameraButtons.length = 0;
    },
  };
}
