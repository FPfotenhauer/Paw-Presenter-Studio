import type { SlidesNavigation } from "@pps/model";
import { createSceneFrame, fitScale, renderScene } from "@pps/renderer";
import type { ControllerContext, NavigationResult, NavigationController, NavigationViewState } from "./controller";
import type { PlayerAction } from "./keys";
import { t } from "./messages";

export function createSlideController(ctx: ControllerContext, nav: SlidesNavigation): NavigationController {
  let host: HTMLElement | undefined;
  let viewport: HTMLElement | undefined;
  let index = 0;
  let observer: ResizeObserver | undefined;
  let onResize: (() => void) | undefined;
  const total = nav.instances.length;

  function show(): void {
    if (!host || !viewport) return;
    viewport.replaceChildren();
    const instance = nav.instances[index];
    const scene = instance && ctx.scenes.get(instance.sceneId);
    if (!scene) {
      const empty = ctx.doc.createElement("p");
      empty.classList.add("pps-empty");
      empty.textContent = t("player.emptyPresentation");
      viewport.appendChild(empty);
      return;
    }
    const frame = createSceneFrame(ctx.doc, renderScene(ctx.render, scene), ctx.size);
    viewport.appendChild(frame.el);
    const avail = { width: viewport.clientWidth - 16, height: viewport.clientHeight - 16 };
    frame.setScale(fitScale(avail, ctx.size, "contain") || 1);
    ctx.notify();
  }

  function go(target: number): NavigationResult {
    if (target < 0 || target >= total) return "at-boundary";
    index = target;
    show();
    return "moved";
  }

  return {
    mount(el, restore) {
      host = el;
      index = restore?.kind === "slides" ? Math.min(Math.max(restore.index, 0), Math.max(total - 1, 0)) : 0;
      viewport = ctx.doc.createElement("div");
      viewport.classList.add("pps-slide");
      host.appendChild(viewport);
      show();
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => show());
        observer.observe(viewport);
      } else {
        onResize = () => show();
        ctx.win.addEventListener("resize", onResize);
      }
    },
    next: () => go(index + 1),
    previous: () => go(index - 1),
    handle(action: PlayerAction) {
      if (action === "first") {
        go(0);
        return true;
      }
      if (action === "last") {
        go(total - 1);
        return true;
      }
      return false;
    },
    snapshot: (): NavigationViewState => ({ kind: "slides", index }),
    status: () => (total === 0 ? t("player.emptyPresentation") : t("player.slideStatus", { index: index + 1, total })),
    dispose() {
      observer?.disconnect();
      if (onResize) ctx.win.removeEventListener("resize", onResize);
      host?.replaceChildren();
    },
  };
}
