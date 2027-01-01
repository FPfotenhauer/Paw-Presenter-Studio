<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createSceneFrame, fitScale, renderScene } from "@pps/renderer";
import { bytesToBase64 } from "@pps/export-html";
import type { AssetStore, PresentationDocument, Rect, Scene, SceneElement } from "@pps/model";
import { allAssetDescriptors } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; assets: AssetStore; scene: Scene; selectedElementId?: string | undefined }>();
const emit = defineEmits<{ select: [id: string | undefined]; command: [command: Command] }>();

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

function commit(element: SceneElement, rect: Rect): void {
  const next = {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.max(MIN_SIZE, Math.round(rect.width)),
    height: Math.max(MIN_SIZE, Math.round(rect.height)),
  };
  emit("command", { type: "SetElementRect", sceneId: props.scene.id, elementId: element.id, rect: next });
}

/** Bearbeitungsebene über der Szene: wählbare, verschiebbare und skalierbare Boxen in logischen Koordinaten. */
function buildOverlay(d: Document): HTMLElement {
  const layer = d.createElement("div");
  layer.className = "edit-overlay";
  layer.style.width = `${props.document.size.width}px`;
  layer.style.height = `${props.document.size.height}px`;
  layer.addEventListener("pointerdown", (e) => {
    if (e.target === layer) emit("select", undefined);
  });
  const ordered = [...props.scene.elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const element of ordered) {
    const box = d.createElement("div");
    box.className = "edit-box";
    box.tabIndex = 0;
    box.setAttribute("role", "button");
    box.setAttribute("aria-label", elementLabel(element));
    box.dataset["elementId"] = element.id;
    box.dataset["testid"] = `box-${element.id}`;
    box.style.zIndex = String(element.zIndex + 1);
    placeBox(box, element.rect);
    const handle = d.createElement("div");
    handle.className = "edit-handle";
    handle.dataset["testid"] = `handle-${element.id}`;
    handle.setAttribute("aria-hidden", "true");
    box.appendChild(handle);

    let drag: { mode: "move" | "resize"; startX: number; startY: number; rect: Rect; current: Rect } | undefined;
    box.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      emit("select", element.id);
      box.focus();
      drag = {
        mode: e.target === handle ? "resize" : "move",
        startX: e.clientX,
        startY: e.clientY,
        rect: { ...element.rect },
        current: { ...element.rect },
      };
      box.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / scale;
      const dy = (e.clientY - drag.startY) / scale;
      drag.current =
        drag.mode === "move"
          ? { ...drag.rect, x: drag.rect.x + dx, y: drag.rect.y + dy }
          : { ...drag.rect, width: Math.max(MIN_SIZE, drag.rect.width + dx), height: Math.max(MIN_SIZE, drag.rect.height + dy) };
      placeBox(box, drag.current);
    });
    const end = (e: PointerEvent): void => {
      if (!drag) return;
      const finished = drag;
      drag = undefined;
      if (box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
      const moved = Math.abs(finished.current.x - finished.rect.x) + Math.abs(finished.current.y - finished.rect.y) +
        Math.abs(finished.current.width - finished.rect.width) + Math.abs(finished.current.height - finished.rect.height);
      if (moved >= 1) commit(element, finished.current);
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", (e) => {
      if (drag) placeBox(box, drag.rect);
      drag = undefined;
      if (box.hasPointerCapture(e.pointerId)) box.releasePointerCapture(e.pointerId);
    });
    box.addEventListener("focus", () => emit("select", element.id));
    box.addEventListener("keydown", (e) => {
      const r = element.rect;
      const step = e.altKey ? 1 : KEY_STEP;
      const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const d2 = delta[e.key];
      if (d2) {
        e.preventDefault();
        if (e.shiftKey) commit(element, { ...r, width: r.width + d2[0], height: r.height + d2[1] });
        else commit(element, { ...r, x: r.x + d2[0], y: r.y + d2[1] });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        emit("command", { type: "DuplicateElement", sceneId: props.scene.id, elementId: element.id });
      } else if ((e.ctrlKey || e.metaKey) && (e.code === "BracketRight" || e.code === "BracketLeft")) {
        e.preventDefault();
        const up = e.code === "BracketRight";
        const action = e.shiftKey ? (up ? "front" : "back") : up ? "forward" : "backward";
        emit("command", { type: "ReorderElement", sceneId: props.scene.id, elementId: element.id, action });
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        emit("command", { type: "RemoveElement", sceneId: props.scene.id, elementId: element.id });
      }
    });
    layer.appendChild(box);
  }
  return layer;
}

function updateSelection(): void {
  for (const box of overlay?.querySelectorAll<HTMLElement>(".edit-box") ?? []) {
    const selected = box.dataset["elementId"] === props.selectedElementId;
    box.classList.toggle("selected", selected);
    box.setAttribute("aria-pressed", String(selected));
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
watch(() => props.selectedElementId, updateSelection);
</script>

<template>
  <div ref="host" class="scene-preview" data-testid="scene-preview" />
</template>
