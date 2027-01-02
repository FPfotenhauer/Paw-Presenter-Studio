import type { ScrollNavigation } from "@pps/model";
import { applyBackdropStyle } from "@pps/design";
import { createSceneFrame, renderScene, type SceneFrame } from "@pps/renderer";
import type { ControllerContext, NavigationResult, NavigationController, NavigationViewState } from "./controller";
import type { PlayerAction } from "./keys";
import { t } from "./messages";
import { currentSceneIndex, nextSceneIndex, previousSceneIndex, scrollProgress } from "./scroll-nav";

const MAX_COLUMN = 1280;

export function createScrollController(ctx: ControllerContext, nav: ScrollNavigation): NavigationController {
  let container: HTMLElement | undefined;
  let strip: HTMLElement | undefined;
  let bar: HTMLElement | undefined;
  let column: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;
  const items: HTMLElement[] = [];
  const frames: SceneFrame[] = [];
  const stationButtons: { button: HTMLElement; itemIndex: number }[] = [];
  let current = 0;
  let pendingRestore: { index: number; fraction: number } | undefined;

  function stripHeight(): number {
    return strip?.offsetHeight ?? 0;
  }

  function tops(): number[] {
    const offset = stripHeight();
    return items.map((el) => el.offsetTop - offset);
  }

  function layout(): void {
    if (!container || !column) return;
    const width = Math.min(container.clientWidth - 32, MAX_COLUMN);
    if (width <= 0) return;
    column.style.width = `${width + 32}px`;
    const scale = width / ctx.size.width;
    for (const f of frames) f.setScale(scale);
  }

  function update(): void {
    if (!container) return;
    const probe = Math.min(120, container.clientHeight / 3);
    current = currentSceneIndex(tops(), container.scrollTop, probe);
    const progress = scrollProgress(container.scrollTop, container.scrollHeight, container.clientHeight);
    if (bar) {
      bar.style.width = `${Math.round(progress * 100)}%`;
      bar.parentElement?.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
    }
    for (const s of stationButtons) {
      if (s.itemIndex === current) s.button.setAttribute("aria-current", "true");
      else s.button.removeAttribute("aria-current");
    }
    ctx.notify();
  }

  function scrollToIndex(i: number, fraction = 0): void {
    if (!container) return;
    const top = tops()[i];
    if (top === undefined) return;
    const itemHeight = items[i]?.offsetHeight ?? 0;
    container.scrollTo({
      top: top + fraction * itemHeight,
      behavior: ctx.isReducedMotion() ? "auto" : "smooth",
    });
  }

  return {
    mount(host, restore) {
      container = ctx.doc.createElement("div");
      container.classList.add("pps-scroll");
      container.setAttribute("tabindex", "0");
      container.setAttribute("role", "region");
      container.setAttribute("aria-label", `${ctx.title} – ${t("player.scrollRegion")}`);
      container.setAttribute("data-navigation-mode", "scroll");
      // Hintergrundbild der Scroll-Seite: scrollt mit dem Inhalt.
      applyBackdropStyle(container.style, ctx.render.design, nav.backdrop, { attachment: "local" });

      strip = ctx.doc.createElement("div");
      strip.classList.add("pps-scroll-strip");
      const track = ctx.doc.createElement("div");
      track.classList.add("pps-progress");
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", t("player.progress"));
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", "0");
      bar = ctx.doc.createElement("span");
      track.appendChild(bar);

      column = ctx.doc.createElement("div");
      column.classList.add("pps-column");

      const stationByInstance = new Map(nav.timeline?.stations.map((s) => [s.instanceId, s]));
      nav.instances.forEach((instance) => {
        const scene = ctx.scenes.get(instance.sceneId);
        if (!scene) return;
        const item = ctx.doc.createElement("div");
        item.classList.add("pps-item");
        item.setAttribute("data-instance-id", instance.id);
        const station = stationByInstance.get(instance.id);
        if (station) {
          const h = ctx.doc.createElement("h2");
          h.classList.add("pps-station");
          h.textContent = station.label;
          if (station.date) {
            const small = ctx.doc.createElement("small");
            small.textContent = station.date;
            h.appendChild(small);
          }
          item.setAttribute("data-station-id", station.id);
          item.appendChild(h);
        }
        const frame = createSceneFrame(ctx.doc, renderScene(ctx.render, scene), ctx.size, 0.5);
        item.appendChild(frame.el);
        column?.appendChild(item);
        items.push(item);
        frames.push(frame);
        if (station) {
          const button = ctx.doc.createElement("button");
          button.setAttribute("type", "button");
          button.classList.add("pps-btn");
          button.textContent = station.date ? `${station.date} · ${station.label}` : station.label;
          const itemIndex = items.length - 1;
          button.addEventListener("click", () => scrollToIndex(itemIndex));
          stationButtons.push({ button, itemIndex });
        }
      });

      if (stationButtons.length > 0) {
        const nav = ctx.doc.createElement("nav");
        nav.setAttribute("aria-label", t("player.stations"));
        nav.style.display = "contents";
        for (const s of stationButtons) nav.appendChild(s.button);
        strip.appendChild(nav);
      }
      strip.appendChild(track);
      if (items.length === 0) {
        const empty = ctx.doc.createElement("p");
        empty.classList.add("pps-empty");
        empty.textContent = t("player.emptyPresentation");
        column.appendChild(empty);
      }
      container.appendChild(strip);
      container.appendChild(column);
      host.appendChild(container);

      layout();
      pendingRestore = restore?.kind === "scroll" ? { index: restore.index, fraction: restore.fraction } : undefined;
      if (pendingRestore) {
        const top = tops()[pendingRestore.index];
        if (top !== undefined) {
          container.scrollTop = top + pendingRestore.fraction * (items[pendingRestore.index]?.offsetHeight ?? 0);
        }
      }
      container.addEventListener("scroll", update, { passive: true });
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => {
          layout();
          update();
        });
        observer.observe(container);
      }
      update();
    },
    next(): NavigationResult {
      if (!container) return "not-applicable";
      const i = nextSceneIndex(tops(), container.scrollTop);
      if (i === undefined) return "at-boundary";
      scrollToIndex(i);
      return "moved";
    },
    previous(): NavigationResult {
      if (!container) return "not-applicable";
      const i = previousSceneIndex(tops(), container.scrollTop);
      if (i === undefined) return "at-boundary";
      scrollToIndex(i);
      return "moved";
    },
    handle(action: PlayerAction) {
      if (action === "first") {
        scrollToIndex(0);
        return true;
      }
      if (action === "last") {
        scrollToIndex(items.length - 1);
        return true;
      }
      return false;
    },
    snapshot(): NavigationViewState {
      if (!container) return { kind: "scroll", index: 0, fraction: 0 };
      const top = tops()[current] ?? 0;
      const h = items[current]?.offsetHeight ?? 1;
      return { kind: "scroll", index: current, fraction: Math.max(0, (container.scrollTop - top) / h) };
    },
    status: () => (items.length === 0 ? t("player.emptyPresentation") : t("player.sceneStatus", { index: current + 1, total: items.length })),
    dispose() {
      observer?.disconnect();
      container?.removeEventListener("scroll", update);
      container?.remove();
      items.length = 0;
      frames.length = 0;
      stationButtons.length = 0;
    },
  };
}
