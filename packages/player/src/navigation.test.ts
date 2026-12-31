import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import type { BoardSection } from "@pps/model";
import {
  goToPathIndex,
  initialBoardState,
  nextPathPoint,
  panFree,
  previousPathPoint,
  returnToPath,
  showOverview,
  zoomFree,
  type BoardContext,
} from "./board-nav";
import { cameraFromFocus } from "./camera";
import { routeKey, type KeyInfo } from "./keys";
import { currentSceneIndex, nextSceneIndex, previousSceneIndex, scrollProgress } from "./scroll-nav";

const vp = { width: 1280, height: 720 };
function board(): BoardContext {
  const doc = createSampleProject().document;
  const section = doc.sections.find((s): s is BoardSection => s.mode === "board")!;
  return { section, reference: doc.size };
}

describe("Boardpfad und freie Navigation (B-04, B-05)", () => {
  it("durchläuft drei Fokuspunkte in gespeicherter Reihenfolge", () => {
    const ctx = board();
    let s = initialBoardState(ctx, vp);
    expect(s.pathIndex).toBe(0);
    expect(s.camera).toEqual(cameraFromFocus(ctx.section.focusPoints[0]!));
    for (const expected of [1, 2]) {
      const r = nextPathPoint(ctx, s);
      expect(r.moved).toBe(true);
      s = r.state;
      expect(s.pathIndex).toBe(expected);
      expect(s.camera).toEqual(cameraFromFocus(ctx.section.focusPoints[expected]!));
    }
    const end = nextPathPoint(ctx, s);
    expect(end).toMatchObject({ moved: false, reason: "at-section-boundary" });
    for (const expected of [1, 0]) {
      s = previousPathPoint(ctx, s).state;
      expect(s.pathIndex).toBe(expected);
    }
    expect(previousPathPoint(ctx, s)).toMatchObject({ moved: false, reason: "at-section-boundary" });
  });

  it("Pfadreihenfolge folgt der gespeicherten Liste, nicht den Koordinaten", () => {
    const ctx = board();
    ctx.section = { ...ctx.section, path: ["f3", "f1", "f2"] };
    const s = initialBoardState(ctx, vp);
    expect(s.camera).toEqual(cameraFromFocus(ctx.section.focusPoints[2]!));
    expect(nextPathPoint(ctx, s).state.camera).toEqual(cameraFromFocus(ctx.section.focusPoints[0]!));
  });

  it("freie Exploration ändert nur die Kamera; „Zum Pfad“ führt zum letzten Pfadpunkt zurück", () => {
    const ctx = board();
    let s = goToPathIndex(ctx, initialBoardState(ctx, vp), 1).state;
    const lastPoint = s.camera;
    s = panFree(ctx, s, vp, 300, -120);
    s = zoomFree(ctx, s, vp, { x: 100, y: 100 }, 2.5);
    expect(s.mode).toBe("free");
    expect(s.pathIndex).toBe(1);
    expect(s.camera).not.toEqual(lastPoint);
    const back = returnToPath(ctx, s);
    expect(back.moved).toBe(true);
    expect(back.state.mode).toBe("guided");
    expect(back.state.camera).toEqual(lastPoint);
  });

  it("Weiter aus freier Exploration setzt den Pfad hinter dem letzten Punkt fort; Zurück kehrt erst zum Punkt zurück", () => {
    const ctx = board();
    let s = goToPathIndex(ctx, initialBoardState(ctx, vp), 1).state;
    s = showOverview(ctx, s, vp);
    expect(s.mode).toBe("free");
    expect(previousPathPoint(ctx, s).state.pathIndex).toBe(1);
    expect(nextPathPoint(ctx, s).state.pathIndex).toBe(2);
  });

  it("Übersicht ist aus jedem Zoom erreichbar (B-03)", () => {
    const ctx = board();
    let s = initialBoardState(ctx, vp);
    s = zoomFree(ctx, s, vp, { x: 0, y: 0 }, 1e6);
    expect(s.camera.z).toBe(20);
    const overview = showOverview(ctx, s, vp);
    expect(overview.camera.z).toBeLessThan(1);
  });

  it("leerer Pfad erzeugt keinen unauflösbaren Zustand", () => {
    const ctx = board();
    ctx.section = { ...ctx.section, path: [] };
    const s = initialBoardState(ctx, vp);
    expect(nextPathPoint(ctx, s)).toMatchObject({ moved: false, reason: "empty-path" });
    expect(returnToPath(ctx, s).moved).toBe(false);
  });
});

describe("Scrollnavigation (S-02, S-03)", () => {
  const tops = [0, 900, 1800, 2700];
  it("Weiter springt relativ zur tatsächlichen Position, auch zwischen Szenen", () => {
    expect(nextSceneIndex(tops, 0)).toBe(1);
    expect(nextSceneIndex(tops, 1000)).toBe(2);
    expect(nextSceneIndex(tops, 2700)).toBeUndefined();
    expect(previousSceneIndex(tops, 1000)).toBe(1);
    expect(previousSceneIndex(tops, 900)).toBe(0);
    expect(previousSceneIndex(tops, 0)).toBeUndefined();
  });
  it("bestimmt aktuelle Szene und Fortschritt", () => {
    expect(currentSceneIndex(tops, 950, 100)).toBe(1);
    expect(currentSceneIndex(tops, 850, 100)).toBe(1);
    expect(scrollProgress(0, 3000, 1000)).toBe(0);
    expect(scrollProgress(2000, 3000, 1000)).toBe(1);
    expect(scrollProgress(0, 500, 1000)).toBe(1);
  });
});

describe("Tastenzuordnung (B-06, Q-08)", () => {
  const base: KeyInfo = { key: "", shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, targetTag: "body", targetEditable: false };
  const key = (k: string, extra: Partial<KeyInfo> = {}): KeyInfo => ({ ...base, key: k, ...extra });

  it("Folien: Pfeile, Leertaste, Pos1/Ende", () => {
    expect(routeKey(key("ArrowRight"), "slides")).toBe("next");
    expect(routeKey(key("ArrowLeft"), "slides")).toBe("previous");
    expect(routeKey(key(" "), "slides")).toBe("next");
    expect(routeKey(key(" ", { shiftKey: true }), "slides")).toBe("previous");
    expect(routeKey(key("Home"), "slides")).toBe("first");
    expect(routeKey(key("End"), "slides")).toBe("last");
  });

  it("Scroll: native Scrolltasten bleiben unberührt", () => {
    for (const k of ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"]) {
      expect(routeKey(key(k), "scroll"), k).toBeUndefined();
    }
    expect(routeKey(key("n"), "scroll")).toBe("next");
  });

  it("Board: Pfeile schwenken, +/- zoomen, 0 Übersicht, G zum Pfad", () => {
    expect(routeKey(key("ArrowLeft"), "board")).toBe("pan-left");
    expect(routeKey(key("+"), "board")).toBe("zoom-in");
    expect(routeKey(key("-"), "board")).toBe("zoom-out");
    expect(routeKey(key("0"), "board")).toBe("overview");
    expect(routeKey(key("g"), "board")).toBe("return-to-path");
    expect(routeKey(key("PageDown"), "board")).toBe("next");
  });

  it("Eingabefelder und Browserkürzel behalten ihre Tasten", () => {
    expect(routeKey(key("n", { targetTag: "input" }), "slides")).toBeUndefined();
    expect(routeKey(key("ArrowRight", { targetTag: "textarea" }), "slides")).toBeUndefined();
    expect(routeKey(key("ArrowRight", { targetEditable: true }), "slides")).toBeUndefined();
    expect(routeKey(key("ArrowRight", { ctrlKey: true }), "slides")).toBeUndefined();
    expect(routeKey(key("Enter", { targetTag: "button" }), "slides")).toBeUndefined();
    expect(routeKey(key(" ", { targetTag: "button" }), "slides")).toBeUndefined();
    expect(routeKey(key("ArrowRight", { targetTag: "button" }), "slides")).toBe("next");
  });
});
