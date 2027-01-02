import type { Navigation, PlayerData, Scene } from "@pps/model";
import type { RenderContext } from "@pps/renderer";
import { createBoardController } from "./board";
import type { ControllerContext, NavigationController } from "./controller";
import { routeKey, type PlayerAction } from "./keys";
import { t } from "./messages";
import { createScrollController } from "./scroll";
import { createSlideController } from "./slides";

export interface PlayerOptions {
  /** Manuelle Vorgabe für reduzierte Bewegung; sonst gilt `prefers-reduced-motion`. */
  reducedMotion?: boolean;
}

export interface PlayerHandle {
  dispose(): void;
  /** Schreibgeschützte Sicht auf den Laufzeitzustand (Tests, Diagnose). */
  getState(): { status: string };
  perform(action: PlayerAction): void;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

/**
 * Startet den Player. Der Player erhält nur validierte, eingefrorene Playerdaten und verändert
 * diese nie (B-02, A-03). Er kennt weder Editor-UI noch History oder IndexedDB.
 */
export function mountPlayer(root: HTMLElement, data: PlayerData, options: PlayerOptions = {}): PlayerHandle {
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  deepFreeze(data);
  const pdoc = data.document;

  const scenes = new Map<string, Scene>(pdoc.scenes.map((s) => [s.id, s]));
  const render: RenderContext = {
    doc,
    design: pdoc.designSnapshot.pack,
    size: pdoc.size,
    defaultBackgroundToken: pdoc.background?.token,
    defaultBackdrop: pdoc.backdrop,
    resolveAssetUrl: (id) => data.assetUrls[id],
  };

  let manualReduced = options.reducedMotion ?? false;
  const mq = typeof win.matchMedia === "function" ? win.matchMedia("(prefers-reduced-motion: reduce)") : undefined;
  const isReduced = (): boolean => manualReduced || (mq?.matches ?? false);

  // --- Aufbau der Hülle
  root.replaceChildren();
  const shell = doc.createElement("div");
  shell.classList.add("pps-player");
  shell.setAttribute("data-pps-player", "");
  const header = doc.createElement("header");
  header.classList.add("pps-bar");
  const controls = doc.createElement("div");
  controls.classList.add("pps-controls");
  const status = doc.createElement("div");
  status.classList.add("pps-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("data-testid", "status");
  const stage = doc.createElement("main");
  stage.classList.add("pps-stage");
  stage.setAttribute("tabindex", "-1");
  const heading = doc.createElement("h1");
  heading.classList.add("pps-sr");
  heading.textContent = pdoc.title;

  function makeButton(label: string, onClick: () => void): HTMLButtonElement {
    const b = doc.createElement("button");
    b.setAttribute("type", "button");
    b.classList.add("pps-btn");
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  const prevBtn = makeButton(t("player.prev"), () => perform("previous"));
  const nextBtn = makeButton(t("player.next"), () => perform("next"));
  prevBtn.setAttribute("data-action", "previous");
  nextBtn.setAttribute("data-action", "next");
  const fsBtn = makeButton(t("player.fullscreen"), () => perform("fullscreen"));
  const motionBtn = makeButton(t("player.reduceMotion"), () => {
    manualReduced = !manualReduced;
    syncMotion();
  });
  motionBtn.setAttribute("aria-pressed", "false");
  controls.append(prevBtn, nextBtn, fsBtn, motionBtn);
  header.append(status, controls);
  shell.append(heading, header, stage);
  root.appendChild(shell);

  function syncMotion(): void {
    shell.setAttribute("data-reduced-motion", String(isReduced()));
    motionBtn.setAttribute("aria-pressed", String(manualReduced));
  }
  syncMotion();
  const onMq = (): void => syncMotion();
  mq?.addEventListener?.("change", onMq);

  // --- Steuerung der Navigation
  let controller: NavigationController | undefined;
  let boundaryMessage = "";

  const cctx: ControllerContext = {
    doc,
    win,
    render,
    size: pdoc.size,
    title: pdoc.title,
    scenes,
    isReducedMotion: isReduced,
    notify: () => updateStatus(),
  };

  function createController(navigation: Navigation): NavigationController {
    switch (navigation.mode) {
      case "slides":
        return createSlideController(cctx, navigation);
      case "scroll":
        return createScrollController(cctx, navigation);
      case "board":
        return createBoardController(cctx, navigation);
    }
  }

  function updateStatus(): void {
    const base = controller?.status() ?? "";
    const text = boundaryMessage ? `${base} – ${boundaryMessage}` : base;
    if (status.textContent !== text) status.textContent = text;
  }

  function start(): void {
    const navigation = pdoc.navigation;
    stage.replaceChildren();
    controller = createController(navigation);
    controller.mount(stage, undefined);
    shell.setAttribute("data-active-mode", navigation.mode);
    updateStatus();
    const focusTarget = stage.querySelector<HTMLElement>("[tabindex='0']");
    (focusTarget ?? stage).focus({ preventScroll: true });
  }

  function requestFullscreen(): void {
    const d = doc;
    if (d.fullscreenElement) {
      void d.exitFullscreen?.();
      return;
    }
    const fn = shell.requestFullscreen as (() => Promise<void>) | undefined;
    if (!fn) {
      boundaryMessage = t("player.fullscreenUnavailable");
      updateStatus();
      return;
    }
    fn.call(shell).catch(() => {
      boundaryMessage = t("player.fullscreenUnavailable");
      updateStatus();
    });
  }

  function step(direction: "next" | "previous"): void {
    if (!controller) return;
    const result = direction === "next" ? controller.next() : controller.previous();
    if (result === "moved" || result === "not-applicable") {
      boundaryMessage = "";
    } else {
      boundaryMessage = direction === "next" ? t("player.endOfPresentation") : t("player.startOfPresentation");
    }
    updateStatus();
  }

  function perform(action: PlayerAction): void {
    switch (action) {
      case "next":
      case "previous":
        step(action);
        return;
      case "fullscreen":
        requestFullscreen();
        return;
      default:
        boundaryMessage = "";
        controller?.handle(action);
        updateStatus();
    }
  }

  const onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented) return;
    const target = e.target instanceof win.HTMLElement ? e.target : null;
    const mode = pdoc.navigation.mode;
    const action = routeKey(
      {
        key: e.key,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        targetTag: target?.tagName.toLowerCase(),
        targetEditable: target?.isContentEditable ?? false,
      },
      mode,
    );
    if (!action) return;
    e.preventDefault();
    perform(action);
  };
  doc.addEventListener("keydown", onKey);

  start();

  return {
    dispose() {
      doc.removeEventListener("keydown", onKey);
      mq?.removeEventListener?.("change", onMq);
      controller?.dispose();
      root.replaceChildren();
    },
    getState: () => ({ status: status.textContent ?? "" }),
    perform,
  };
}
