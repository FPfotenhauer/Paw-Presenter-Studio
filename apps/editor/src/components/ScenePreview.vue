<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createSceneFrame, fitScale, renderScene } from "@pps/renderer";
import { bytesToBase64 } from "@pps/export-html";
import type { AssetStore, PresentationDocument, Rect, Scene, SceneElement } from "@pps/model";
import { allAssetDescriptors } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";
import type { ZoomSetting } from "../zoom";

/** `zoom`: einpassen, auf Breite einpassen oder fester Maßstab (1 = 100 %); gehört dem Aufrufer (Fußzeile). */
const props = defineProps<{ document: PresentationDocument; assets: AssetStore; scene: Scene; selectedElementIds?: string[]; zoom?: ZoomSetting }>();
const emit = defineEmits<{ select: [ids: string[]]; command: [command: Command]; scaled: [scale: number]; zoomStep: [direction: 1 | -1] }>();

const MIN_SIZE = 20;
const KEY_STEP = 10;

const host = ref<HTMLElement | null>(null);
let observer: ResizeObserver | undefined;
let frame: ReturnType<typeof createSceneFrame> | undefined;
let overlay: HTMLElement | undefined;
let scale = 1;

const stage = ref<HTMLElement | null>(null);

function onWheel(e: WheelEvent): void {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  emit("zoomStep", e.deltaY < 0 ? 1 : -1);
}

function assetUrl(id: string): string | undefined {
  const bytes = props.assets.get(id);
  const desc = allAssetDescriptors(props.document).find((a) => a.id === id);
  return bytes && desc ? `data:${desc.mime};base64,${bytesToBase64(bytes)}` : undefined;
}

function elementLabel(element: SceneElement): string {
  const name =
    element.type === "text"
      ? element.content
      : element.type === "markdown"
        ? element.source
        : element.type === "shape"
          ? t(`app.shape.${element.shape}` as const)
          : element.alt;
  return t("app.elementBox", { kind: t(`app.kind.${element.type}` as const), name: name.slice(0, 40) });
}

function placeBox(box: HTMLElement, rect: Rect, rotation = Number(box.dataset["rotation"] ?? 0)): void {
  box.dataset["rotation"] = String(rotation);
  box.style.transform = rotation ? `rotate(${rotation}deg)` : "";
  box.style.left = `${rect.x}px`;
  box.style.top = `${rect.y}px`;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
}

function normalize(rect: Rect): Rect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.max(MIN_SIZE, Math.round(rect.width)),
    height: Math.max(MIN_SIZE, Math.round(rect.height)),
  };
}

type HandleId = "nw" | "ne" | "sw" | "se" | "w" | "e";
const ROTATE_SNAP = 15;
const CORNER_HANDLES: HandleId[] = ["nw", "ne", "sw", "se"];
/** Linien und Pfeile haben nur zwei Anfasspunkte an den Enden (links/rechts auf der Mittellinie). */
const LINE_HANDLES: HandleId[] = ["w", "e"];

/**
 * Neues Rechteck nach Ziehen eines Anfasspunkts um (dx, dy) in Bildschirmrichtung.
 * Bei gedrehten Elementen wird im Elementkoordinatensystem gerechnet; die gegenüberliegende Ecke/Kante bleibt auch in Weltkoordinaten fest.
 */
function resizeRect(rect: Rect, handle: HandleId, sdx: number, sdy: number, rotation = 0): Rect {
  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = sdx * cos + sdy * sin;
  const dy = -sdx * sin + sdy * cos;
  const local = resizeLocal(rect, handle, dx, dy);
  if (!rotation) return local;
  const anchor = { x: handle.includes("e") ? rect.x : handle.includes("w") ? rect.x + rect.width : rect.x + rect.width / 2, y: handle.includes("s") ? rect.y : handle.includes("n") ? rect.y + rect.height : rect.y + rect.height / 2 };
  const world = (r: Rect): { x: number; y: number } => {
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const ax = anchor.x - cx;
    const ay = anchor.y - cy;
    return { x: cx + ax * cos - ay * sin, y: cy + ax * sin + ay * cos };
  };
  const before = world(rect);
  const after = world(local);
  return { ...local, x: local.x + before.x - after.x, y: local.y + before.y - after.y };
}

function resizeLocal(rect: Rect, handle: HandleId, dx: number, dy: number): Rect {
  let { x, y, width, height } = rect;
  if (handle.includes("e")) width = Math.max(MIN_SIZE, width + dx);
  if (handle.includes("w")) {
    const w = Math.max(MIN_SIZE, width - dx);
    x += width - w;
    width = w;
  }
  if (handle.includes("s")) height = Math.max(MIN_SIZE, height + dy);
  if (handle.includes("n")) {
    const h = Math.max(MIN_SIZE, height - dy);
    y += height - h;
    height = h;
  }
  return { x, y, width, height };
}

function commitRects(items: { id: string; rect: Rect }[]): void {
  emit("command", { type: "SetElementRects", sceneId: props.scene.id, rects: items.map((i) => ({ elementId: i.id, rect: normalize(i.rect) })) });
}

/** Lokaler Stand der Auswahl: gilt sofort, auch bevor die Props nach dem Emit nachziehen. */
let sel: string[] = [];
/** Wer ein Gruppenmitglied wählt, wählt die ganze Gruppe. */
function expand(ids: string[]): string[] {
  const groups = new Set(props.scene.elements.filter((e) => ids.includes(e.id) && e.groupId !== undefined).map((e) => e.groupId));
  return [...new Set([...ids, ...props.scene.elements.filter((e) => e.groupId !== undefined && groups.has(e.groupId)).map((e) => e.id)])];
}
function setSel(ids: string[]): void {
  sel = expand(ids);
  updateSelection();
  emit("select", [...sel]);
}
const isAdditive = (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): boolean => e.shiftKey || e.ctrlKey || e.metaKey;
const rectOfId = (id: string): Rect | undefined => props.scene.elements.find((e) => e.id === id)?.rect;
const boxOf = (id: string): HTMLElement | null => overlay?.querySelector<HTMLElement>(`[data-element-id="${CSS.escape(id)}"]`) ?? null;

/** Positioniert die Gruppenrahmen um die (ggf. gerade gezogenen) Mitglieder. */
function placeFrames(layer: HTMLElement | undefined, live?: Map<string, Rect>): void {
  const pad = 6;
  for (const f of layer?.querySelectorAll<HTMLElement>(".edit-group") ?? []) {
    const rects = (f.dataset["members"] ?? "").split(",").flatMap((id) => {
      const r = live?.get(id) ?? rectOfId(id);
      return r ? [r] : [];
    });
    if (rects.length === 0) continue;
    const x = Math.min(...rects.map((r) => r.x)) - pad;
    const y = Math.min(...rects.map((r) => r.y)) - pad;
    f.style.left = `${x}px`;
    f.style.top = `${y}px`;
    f.style.width = `${Math.max(...rects.map((r) => r.x + r.width)) + pad - x}px`;
    f.style.height = `${Math.max(...rects.map((r) => r.y + r.height)) + pad - y}px`;
  }
}

/** Bearbeitungsebene über der Szene: wählbare, verschiebbare und skalierbare Boxen in logischen Koordinaten. */
function buildOverlay(d: Document): HTMLElement {
  const layer = d.createElement("div");
  layer.className = "edit-overlay";
  layer.style.width = `${props.document.size.width}px`;
  layer.style.height = `${props.document.size.height}px`;
  // Leere Fläche: Gummiband-Auswahl (Umschalt/Strg ergänzt die Auswahl), ein einfacher Klick hebt sie auf.
  let band: { x0: number; y0: number; base: string[]; el: HTMLElement; moved: boolean } | undefined;
  const logical = (e: PointerEvent): { x: number; y: number } => {
    const r = layer.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  layer.addEventListener("pointerdown", (e) => {
    if (e.target !== layer || e.button !== 0) return;
    const p = logical(e);
    const el = d.createElement("div");
    el.className = "edit-marquee";
    el.setAttribute("aria-hidden", "true");
    layer.appendChild(el);
    band = { x0: p.x, y0: p.y, base: isAdditive(e) ? [...sel] : [], el, moved: false };
    layer.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  layer.addEventListener("pointermove", (e) => {
    if (!band) return;
    const p = logical(e);
    const x = Math.min(band.x0, p.x);
    const y = Math.min(band.y0, p.y);
    const w = Math.abs(p.x - band.x0);
    const h = Math.abs(p.y - band.y0);
    if (w + h > 4) band.moved = true;
    band.el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    if (!band.moved) return;
    const hit = props.scene.elements.filter((el) => el.rect.x < x + w && x < el.rect.x + el.rect.width && el.rect.y < y + h && y < el.rect.y + el.rect.height).map((el) => el.id);
    sel = expand([...band.base, ...hit]);
    updateSelection();
  });
  const endBand = (e: PointerEvent): void => {
    if (!band) return;
    const done = band;
    band = undefined;
    done.el.remove();
    if (layer.hasPointerCapture(e.pointerId)) layer.releasePointerCapture(e.pointerId);
    setSel(done.moved ? sel : done.base);
  };
  layer.addEventListener("pointerup", endBand);
  layer.addEventListener("pointercancel", endBand);

  // Gruppenrahmen: gestrichelte Umrandung aller Mitglieder (nur Anzeige)
  const groupIds = [...new Set(props.scene.elements.map((e) => e.groupId).filter((g): g is string => g !== undefined))];
  for (const gid of groupIds) {
    const frameEl = d.createElement("div");
    frameEl.className = "edit-group";
    frameEl.dataset["groupFrame"] = gid;
    frameEl.dataset["members"] = props.scene.elements.filter((e) => e.groupId === gid).map((e) => e.id).join(",");
    frameEl.setAttribute("aria-hidden", "true");
    layer.appendChild(frameEl);
  }
  placeFrames(layer);

  const ordered = [...props.scene.elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const element of ordered) {
    const box = d.createElement("div");
    box.className = "edit-box";
    box.tabIndex = 0;
    box.setAttribute("role", "button");
    box.setAttribute("aria-label", elementLabel(element) + (element.groupId ? ` ${t("app.groupedSuffix")}` : ""));
    if (element.groupId) box.dataset["groupId"] = element.groupId;
    box.dataset["elementId"] = element.id;
    box.dataset["testid"] = `box-${element.id}`;
    box.style.zIndex = String(element.zIndex + 1);
    placeBox(box, element.rect, element.rotation ?? 0);
    const isLine = element.type === "shape" && (element.shape === "line" || element.shape === "arrow");
    if (isLine) box.classList.add("is-line");
    const handles = new Map<HTMLElement, HandleId>();
    for (const id of isLine ? LINE_HANDLES : CORNER_HANDLES) {
      const handle = d.createElement("div");
      handle.className = `edit-handle handle-${id}`;
      handle.dataset["testid"] = id === "se" || (isLine && id === "e") ? `handle-${element.id}` : `handle-${element.id}-${id}`;
      handle.setAttribute("aria-hidden", "true");
      box.appendChild(handle);
      handles.set(handle, id);
    }

    const rotateHandle = d.createElement("div");
    rotateHandle.className = "edit-handle handle-rot";
    rotateHandle.dataset["testid"] = `handle-${element.id}-rot`;
    rotateHandle.setAttribute("aria-hidden", "true");
    box.appendChild(rotateHandle);
    const badge = d.createElement("div");
    badge.className = "rot-badge";
    badge.setAttribute("aria-hidden", "true");
    box.appendChild(badge);
    let rotating: { cx: number; cy: number; startAngle: number; startRotation: number; current: number } | undefined;

    // Verschieben bewegt die ganze Auswahl; Skalieren gilt nur für das Element am Griff.
    let drag: { mode: "move" | "resize"; handle?: HandleId; startX: number; startY: number; items: { id: string; rect: Rect }[]; current: Map<string, Rect>; collapse: boolean } | undefined;
    box.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (e.target === rotateHandle) {
        setSel([element.id]);
        box.focus();
        const r = box.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const startRotation = Number(box.dataset["rotation"] ?? 0);
        rotating = { cx, cy, startAngle: Math.atan2(e.clientY - cy, e.clientX - cx), startRotation, current: startRotation };
        box.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      const handle = e.target instanceof HTMLElement ? handles.get(e.target) : undefined;
      const resizing = handle !== undefined;
      if (isAdditive(e) && !resizing) {
        const wasSelected = sel.includes(element.id);
        const members = expand([element.id]);
        setSel(wasSelected ? sel.filter((id) => !members.includes(id)) : [...sel, ...members]);
        if (!wasSelected) box.focus();
        e.preventDefault();
        return;
      }
      let collapse = false;
      if (resizing) setSel([element.id]);
      else if (!sel.includes(element.id)) setSel([element.id]);
      else collapse = sel.length > 1; // Klick ohne Ziehen auf ein Mitglied der Auswahl wählt nur dieses
      box.focus();
      const ids = resizing ? [element.id] : [...sel];
      const items = ids.flatMap((id) => {
        const r = rectOfId(id);
        return r ? [{ id, rect: { ...r } }] : [];
      });
      drag = { mode: resizing ? "resize" : "move", ...(handle ? { handle } : {}), startX: e.clientX, startY: e.clientY, items, current: new Map(items.map((i) => [i.id, { ...i.rect }])), collapse };
      box.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    box.addEventListener("pointermove", (e) => {
      if (rotating) {
        const delta = ((Math.atan2(e.clientY - rotating.cy, e.clientX - rotating.cx) - rotating.startAngle) * 180) / Math.PI;
        let next = rotating.startRotation + delta;
        if (e.shiftKey) next = Math.round(next / ROTATE_SNAP) * ROTATE_SNAP;
        next = Math.round((((next % 360) + 360) % 360) * 10) / 10;
        rotating.current = next;
        const rect = rectOfId(element.id);
        if (rect) placeBox(box, rect, next);
        badge.textContent = `${next}°`;
        badge.classList.add("visible");
        return;
      }
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / scale;
      const dy = (e.clientY - drag.startY) / scale;
      for (const item of drag.items) {
        const next =
          drag.mode === "move"
            ? { ...item.rect, x: item.rect.x + dx, y: item.rect.y + dy }
            : resizeRect(item.rect, drag.handle ?? "se", dx, dy, Number(boxOf(item.id)?.dataset["rotation"] ?? 0));
        drag.current.set(item.id, next);
        const b = boxOf(item.id);
        if (b) placeBox(b, next);
      }
      placeFrames(overlay, drag.current);
    });
    const end = (e: PointerEvent): void => {
      if (rotating) {
        const finished = rotating;
        rotating = undefined;
        badge.classList.remove("visible");
        if (box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
        if (finished.current !== finished.startRotation) emit("command", { type: "SetElementsStyle", sceneId: props.scene.id, elementIds: [element.id], patch: { rotation: finished.current } });
        return;
      }
      if (!drag) return;
      const finished = drag;
      drag = undefined;
      if (box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
      const changed = finished.items.filter((i) => {
        const c = finished.current.get(i.id) ?? i.rect;
        return Math.abs(c.x - i.rect.x) + Math.abs(c.y - i.rect.y) + Math.abs(c.width - i.rect.width) + Math.abs(c.height - i.rect.height) >= 1;
      });
      if (changed.length > 0) commitRects(changed.map((i) => ({ id: i.id, rect: finished.current.get(i.id) ?? i.rect })));
      else if (finished.collapse) setSel([element.id]);
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", (e) => {
      if (rotating) {
        const rect = rectOfId(element.id);
        if (rect) placeBox(box, rect, rotating.startRotation);
        badge.classList.remove("visible");
        rotating = undefined;
      }
      if (drag) for (const i of drag.items) {
        const b = boxOf(i.id);
        if (b) placeBox(b, i.rect);
      }
      drag = undefined;
      if (box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
    });
    box.addEventListener("focus", () => {
      if (!sel.includes(element.id)) setSel([element.id]);
    });
    box.addEventListener("keydown", (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      const step = e.altKey ? 1 : KEY_STEP;
      const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const d2 = delta[e.key];
      const ids = sel.includes(element.id) ? sel : expand([element.id]);
      if (d2) {
        e.preventDefault();
        const items = ids.flatMap((id) => {
          const r = rectOfId(id);
          if (!r) return [];
          return [{ id, rect: e.shiftKey ? { ...r, width: r.width + d2[0], height: r.height + d2[1] } : { ...r, x: r.x + d2[0], y: r.y + d2[1] } }];
        });
        commitRects(items);
      } else if (ctrl && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSel(props.scene.elements.map((el) => el.id));
      } else if (ctrl && e.key.toLowerCase() === "g") {
        e.preventDefault();
        emit("command", { type: e.shiftKey ? "UngroupElements" : "GroupElements", sceneId: props.scene.id, elementIds: [...ids] });
      } else if (ctrl && e.key.toLowerCase() === "d") {
        e.preventDefault();
        emit("command", { type: "DuplicateElements", sceneId: props.scene.id, elementIds: [...ids] });
      } else if (ctrl && (e.code === "BracketRight" || e.code === "BracketLeft")) {
        e.preventDefault();
        const up = e.code === "BracketRight";
        const action = e.shiftKey ? (up ? "front" : "back") : up ? "forward" : "backward";
        emit("command", { type: "ReorderElements", sceneId: props.scene.id, elementIds: [...ids], action });
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        emit("command", { type: "RemoveElements", sceneId: props.scene.id, elementIds: [...ids] });
      } else if (e.key === "Escape" && sel.length > 0) {
        e.preventDefault();
        setSel([]);
      }
    });
    layer.appendChild(box);
  }
  return layer;
}

function updateSelection(): void {
  for (const box of overlay?.querySelectorAll<HTMLElement>(".edit-box") ?? []) {
    const selected = sel.includes(box.dataset["elementId"] ?? "");
    box.classList.toggle("selected", selected);
    box.setAttribute("aria-pressed", String(selected));
  }
  for (const f of overlay?.querySelectorAll<HTMLElement>(".edit-group") ?? []) {
    const members = (f.dataset["members"] ?? "").split(",");
    f.classList.toggle("selected", members.every((id) => sel.includes(id)));
  }
}

function draw(): void {
  const el = host.value;
  if (!el) return;
  const focusedId = el.contains(el.ownerDocument.activeElement)
    ? (el.ownerDocument.activeElement as HTMLElement).dataset["elementId"]
    : undefined;
  el.replaceChildren();
  const rendered = renderScene(
    {
      doc: el.ownerDocument,
      design: props.document.designSnapshot.pack,
      size: props.document.size,
      defaultBackgroundToken: props.document.background?.token,
      defaultBackdrop: props.document.backdrop,
      resolveAssetUrl: assetUrl,
    },
    props.scene,
  );
  frame = createSceneFrame(el.ownerDocument, rendered, props.document.size);
  frame.el.style.position = "relative";
  overlay = buildOverlay(el.ownerDocument);
  frame.el.appendChild(overlay);
  el.appendChild(frame.el);
  fit();
  updateSelection();
  if (focusedId) {
    // Nach einer Änderung per Tastatur wird die Ebene neu aufgebaut; der Fokus bleibt am selben Element.
    overlay.querySelector<HTMLElement>(`[data-element-id="${CSS.escape(focusedId)}"]`)?.focus({ preventScroll: true });
  }
}

function fit(): void {
  const el = host.value;
  if (!el || !frame) return;
  const mode = props.zoom ?? "fit";
  const size = props.document.size;
  let s: number;
  if (mode === "fit") {
    el.style.width = "";
    el.style.height = "";
    s = fitScale({ width: el.clientWidth - 2, height: el.clientHeight - 2 }, size, "contain");
  } else {
    if (mode === "width") {
      // Breite der Bühne ohne Innenabstand (eine eventuelle Bildlaufleiste ist in clientWidth bereits abgezogen).
      const st = stage.value;
      const cs = st ? getComputedStyle(st) : undefined;
      const inner = st ? st.clientWidth - parseFloat(cs?.paddingLeft ?? "0") - parseFloat(cs?.paddingRight ?? "0") : 0;
      s = Math.max(0.05, (inner - 2) / size.width);
    } else s = mode;
    el.style.width = `${Math.round(size.width * s) + 2}px`;
    el.style.height = `${Math.round(size.height * s) + 2}px`;
  }
  if (s > 0) {
    frame.setScale(s);
    scale = s;
    emit("scaled", s);
    if (overlay) {
      overlay.style.transform = `scale(${s})`;
      overlay.style.setProperty("--s", String(s));
    }
  }
}

onMounted(() => {
  draw();
  stage.value?.addEventListener("wheel", onWheel, { passive: false });
  if (host.value && typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(fit);
    observer.observe(host.value);
    if (stage.value) observer.observe(stage.value); // Breite einpassen folgt der Bühne (auch bei erscheinender Bildlaufleiste)
  }
});
onBeforeUnmount(() => {
  observer?.disconnect();
  stage.value?.removeEventListener("wheel", onWheel);
});
watch(() => props.zoom, fit);
watch(() => [props.document, props.scene, props.assets], draw);
watch(
  () => props.selectedElementIds,
  (ids) => {
    sel = [...(ids ?? [])];
    updateSelection();
  },
  { immediate: true },
);
</script>

<template>
  <div class="scene-view">
    <div ref="stage" class="scene-stage">
      <div ref="host" class="scene-preview" data-testid="scene-preview" />
    </div>
  </div>
</template>
