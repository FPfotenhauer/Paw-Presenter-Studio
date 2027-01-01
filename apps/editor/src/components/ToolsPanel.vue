<script setup lang="ts">
import type { ShapeKind } from "@pps/model";
import { SHAPE_KINDS } from "@pps/model";
import { t, type MessageKey } from "../i18n/de";

defineProps<{ canInsert: boolean }>();
const emit = defineEmits<{
  insert: [kind: "text" | "markdown" | "image"];
  insertShape: [shape: ShapeKind];
}>();

/** Feather-artige Linienicons (24×24, Kontur); eine Pfadangabe je Icon. */
const ICON = {
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  markdown: "M3 6h18v12H3zM6 15V9l3 3 3-3v6M16 9v6M14 13l2 2 2-2",
  image: "M3 4h18v16H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 16l-5-5L6 20",
  rectangle: "M4 6h16v12H4z",
  roundedRectangle: "M8 6h8a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4z",
  ellipse: "M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7z",
  triangle: "M12 5l9 14H3z",
  line: "M4 20L20 4",
  arrow: "M4 20L19 5M10 5h9v9",
} as const;

const shapeKeys: Record<ShapeKind, MessageKey> = {
  rectangle: "app.shape.rectangle",
  roundedRectangle: "app.shape.roundedRectangle",
  ellipse: "app.shape.ellipse",
  triangle: "app.shape.triangle",
  line: "app.shape.line",
  arrow: "app.shape.arrow",
};
</script>

<template>
  <section class="panel tools" role="group" :aria-label="t('app.tools.insert')">
    <h2>{{ t("app.tools.insert") }}</h2>

    <h3 class="tool-heading">{{ t("app.tools.group.text") }}</h3>
    <div class="tool-grid">
      <button type="button" class="tool" :disabled="!canInsert" data-testid="insert-text" :title="t('app.insertText')" @click="emit('insert', 'text')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.text" /></svg>
        <span>{{ t("app.insertText") }}</span>
      </button>
      <button type="button" class="tool" :disabled="!canInsert" data-testid="insert-markdown" :title="t('app.insertMarkdown')" @click="emit('insert', 'markdown')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.markdown" /></svg>
        <span>{{ t("app.insertMarkdown") }}</span>
      </button>
    </div>

    <h3 class="tool-heading">{{ t("app.tools.group.media") }}</h3>
    <div class="tool-grid">
      <button type="button" class="tool" :disabled="!canInsert" data-testid="insert-image" :title="t('app.insertImage')" @click="emit('insert', 'image')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.image" /></svg>
        <span>{{ t("app.insertImage") }}</span>
      </button>
    </div>

    <h3 class="tool-heading">{{ t("app.tools.group.shapes") }}</h3>
    <div class="tool-grid">
      <button
        v-for="shape in SHAPE_KINDS"
        :key="shape"
        type="button"
        class="tool"
        :disabled="!canInsert"
        :data-testid="`insert-shape-${shape}`"
        :title="t(shapeKeys[shape])"
        :aria-label="t(shapeKeys[shape])"
        @click="emit('insertShape', shape)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON[shape]" /></svg>
        <span>{{ t(shapeKeys[shape]) }}</span>
      </button>
    </div>
    <p v-if="!canInsert" class="hint" data-testid="tools-need-scene">{{ t("app.tools.needScene") }}</p>
  </section>
</template>
