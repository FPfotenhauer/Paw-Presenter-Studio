import { describe, expect, it } from "vitest";
import {
  baseScale,
  clampCamera,
  clampZoom,
  fitToBounds,
  panByScreen,
  placementBounds,
  screenToWorld,
  worldToScreen,
  worldTransform,
  zoomAt,
  type Camera,
} from "./camera";

const ref = { width: 1920, height: 1080 };
const vp = { width: 1280, height: 720 };

describe("Kameratransformation (B-02, B-03)", () => {
  it("Basisfit passt die Referenzszene in den Viewport", () => {
    expect(baseScale(vp, ref)).toBeCloseTo(2 / 3);
    expect(baseScale({ width: 1000, height: 1000 }, ref)).toBeCloseTo(1000 / 1920);
  });

  it("ist umkehrbar (Welt → Bildschirm → Welt)", () => {
    const cam: Camera = { cx: 2345.5, cy: -120.25, z: 1.7 };
    for (const p of [{ x: 0, y: 0 }, { x: 5000, y: 1234 }, { x: -800, y: 400 }]) {
      const back = screenToWorld(worldToScreen(p, vp, ref, cam), vp, ref, cam);
      expect(back.x).toBeCloseTo(p.x, 9);
      expect(back.y).toBeCloseTo(p.y, 9);
    }
  });

  it("Kameramittelpunkt liegt in der Viewportmitte", () => {
    const cam: Camera = { cx: 960, cy: 540, z: 1 };
    expect(worldToScreen({ x: 960, y: 540 }, vp, ref, cam)).toEqual({ x: 640, y: 360 });
  });

  it("Zoom zum Zeiger hält den Weltpunkt unter dem Zeiger fest", () => {
    const cam: Camera = { cx: 960, cy: 540, z: 1 };
    const anchor = { x: 900, y: 150 };
    const before = screenToWorld(anchor, vp, ref, cam);
    for (const factor of [1.5, 0.4, 3]) {
      const zoomed = zoomAt(cam, vp, ref, anchor, factor);
      const after = screenToWorld(anchor, vp, ref, zoomed);
      expect(after.x).toBeCloseTo(before.x, 9);
      expect(after.y).toBeCloseTo(before.y, 9);
      expect(zoomed.z).toBeCloseTo(cam.z * factor, 9);
    }
  });

  it("begrenzt den Zoom", () => {
    const cam: Camera = { cx: 0, cy: 0, z: 1 };
    expect(zoomAt(cam, vp, ref, { x: 0, y: 0 }, 1e9).z).toBe(20);
    expect(zoomAt(cam, vp, ref, { x: 0, y: 0 }, 1e-9).z).toBe(0.05);
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(clampCamera({ cx: 1e12, cy: -1e12, z: 1 }, undefined)).toEqual({ cx: 1_000_000, cy: -1_000_000, z: 1 });
  });

  it("Pan verschiebt nur die Kamera: Inhalt folgt dem Zeiger", () => {
    const cam: Camera = { cx: 960, cy: 540, z: 2 };
    const world = { x: 1000, y: 500 };
    const s0 = worldToScreen(world, vp, ref, cam);
    const panned = panByScreen(cam, vp, ref, 120, -40);
    const s1 = worldToScreen(world, vp, ref, panned);
    expect(s1.x - s0.x).toBeCloseTo(120, 9);
    expect(s1.y - s0.y).toBeCloseTo(-40, 9);
    expect(panned.z).toBe(2);
  });

  it("Fit-to-content zeigt alle Platzierungen mit Rand", () => {
    const placements = [
      { id: "a", sceneId: "s", x: 0, y: 0, scale: 1 },
      { id: "b", sceneId: "s", x: 2500, y: 400, scale: 1 },
      { id: "c", sceneId: "s", x: 1200, y: 1500, scale: 0.8 },
    ];
    const b = placementBounds(placements, ref)!;
    expect(b).toEqual({ minX: 0, minY: 0, maxX: 4420, maxY: 2364 });
    const cam = fitToBounds(b, vp, ref, 80);
    for (const corner of [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }]) {
      const s = worldToScreen(corner, vp, ref, cam);
      expect(s.x).toBeGreaterThanOrEqual(-1e-6);
      expect(s.x).toBeLessThanOrEqual(vp.width + 1e-6);
      expect(s.y).toBeGreaterThanOrEqual(-1e-6);
      expect(s.y).toBeLessThanOrEqual(vp.height + 1e-6);
    }
    expect(placementBounds([], ref)).toBeUndefined();
  });

  it("CSS-Transform bildet den Kameramittelpunkt auf die Viewportmitte ab", () => {
    const cam: Camera = { cx: 3460, cy: 940, z: 1 };
    const { tx, ty, scale } = worldTransform(vp, ref, cam);
    expect(3460 * scale + tx).toBeCloseTo(640, 9);
    expect(940 * scale + ty).toBeCloseTo(360, 9);
  });

  it("Resize ändert nicht die gespeicherte Kamera, Fokus bleibt zentriert", () => {
    const cam: Camera = { cx: 3460, cy: 940, z: 1.2 };
    for (const v of [{ width: 800, height: 600 }, { width: 2560, height: 1440 }, { width: 390, height: 844 }]) {
      const s = worldToScreen({ x: cam.cx, y: cam.cy }, v, ref, cam);
      expect(s.x).toBeCloseTo(v.width / 2, 9);
      expect(s.y).toBeCloseTo(v.height / 2, 9);
    }
  });
});
