<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createSceneFrame, fitScale, renderScene } from "@pps/renderer";
import { bytesToBase64 } from "@pps/export-html";
import type { AssetStore, PresentationDocument, Rect, Scene, SceneElement } from "@pps/model";
import { allAssetDescriptors } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; assets: AssetStore; scene: Scene; selectedElementIds?: string[] }>();
const emit = defineEmits<{ select: [ids: string[]]; command: [command: Command] }>();

const MIN_SIZE = 20;
const KEY_STEP = 10;

const host = ref<HTMLElement | null>(null);
let observer: ResizeObserver | undefined;
let frame: ReturnType<typeof createSceneFrame> | undefined;
let overlay: HTMLElement | undefined;
let scale = 1;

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

function placeBox(box: HTMLElement, rect: Rect): void {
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
    placeBox(box, element.rect);
    const handle = d.createElement("div");
    handle.className = "edit-handle";
    handle.dataset["testid"] = `handle-${element.id}`;
    handle.setAttribute("aria-hidden", "true");
    box.appendChild(handle);

    // Verschieben bewegt die ganze Auswahl; Skalieren gilt nur für das Element am Griff.
    let drag: { mode: "move" | "resize"; startX: number; startY: number; items: { id: string; rect: Rect }[]; current: Map<string, Rect>; collapse: boolean } | undefined;
    box.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const resizing = e.target === handle;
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
      drag = { mode: resizing ? "resize" : "move", startX: e.clientX, startY: e.clientY, items, current: new Map(items.map((i) => [i.id, { ...i.rect }])), collapse };
      box.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / scale;
      const dy = (e.clientY - drag.startY) / scale;
      for (const item of drag.items) {
        const next =
          drag.mode === "move"
            ? { ...item.rect, x: item.rect.x + dx, y: item.rect.y + dy }
            : { ...item.rect, width: Math.max(MIN_SIZE, item.rect.width + dx), height: Math.max(MIN_SIZE, item.rect.height + dy) };
        drag.current.set(item.id, next);
        const b = boxOf(item.id);
        if (b) placeBox(b, next);
      }
      placeFrames(overlay, drag.current);
    });
    const end = (e: PointerEvent): void => {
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
  const s = fitScale({ width: el.clientWidth - 2, height: el.clientHeight - 2 }, props.document.size, "contain");
  if (s > 0) {
    frame.setScale(s);
    scale = s;
    if (overlay) {
      overlay.style.transform = `scale(${s})`;
      overlay.style.setProperty("--s", String(s));
    }
  }
}

onMounted(() => {
  draw();
  if (host.value && typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(fit);
    observer.observe(host.value);
  }
});
onBeforeUnmount(() => observer?.disconnect());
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
  <div ref="host" class="scene-preview" data-testid="scene-preview" />
</template>
