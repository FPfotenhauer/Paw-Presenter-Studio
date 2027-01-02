<script setup lang="ts">
import type { ShapeKind } from "@pps/model";
import type { ElementAlign, ElementOrderAction } from "@pps/editor-core";
import { SHAPE_KINDS } from "@pps/model";
import { computed, ref } from "vue";
import { t, type MessageKey } from "../i18n/de";

const props = defineProps<{ backdropOpen?: boolean; canInsert: boolean; selectionCount: number; canGroup: boolean; canUngroup: boolean }>();
const emit = defineEmits<{
  toggleBackdrop: [];
  insert: [kind: "text" | "markdown" | "image"];
  insertShape: [shape: ShapeKind];
  order: [action: ElementOrderAction];
  align: [align: ElementAlign, relativeTo: "scene" | "selection"];
  distribute: [axis: "horizontal" | "vertical"];
  group: [];
  ungroup: [];
  duplicate: [];
  delete: [];
}>();

/** Feather-artige Linienicons (24×24, Kontur); eine Pfadangabe je Icon. */
const ICON = {
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  markdown: "M3 6h18v12H3zM6 15V9l3 3 3-3v6M16 9v6M14 13l2 2 2-2",
  backdrop: "M3 4h18v16H3zM3 10h18M3 16h18M9 4v16M15 4v16",
  image: "M3 4h18v16H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 16l-5-5L6 20",
  rectangle: "M4 6h16v12H4z",
  roundedRectangle: "M8 6h8a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4z",
  ellipse: "M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7z",
  triangle: "M12 5l9 14H3z",
  line: "M4 20L20 4",
  arrow: "M4 20L19 5M10 5h9v9",
  front: "M4 4h10v10H4zM10 10h10v10H10z",
  forward: "M4 12h8v8H4zM9 4h11v11H9z",
  backward: "M12 4h8v8h-8zM4 9h11v11H4z",
  back: "M10 10h10v10H10zM4 4h10v10H4z",
  left: "M4 3v18M8 7h12v4H8zM8 14h7v4H8z",
  centerH: "M12 3v18M5 7h14v4H5zM8 14h8v4H8z",
  right: "M20 3v18M4 7h12v4H4zM9 14h7v4H9z",
  top: "M3 4h18M7 8v12h4V8zM14 8v7h4V8z",
  middleV: "M3 12h18M7 5v14h4V5zM14 8v8h4V8z",
  bottom: "M3 20h18M7 4v12h4V4zM14 9v7h4V9z",
  group: "M3 3h18v18H3zM7 8h6v5H7zM12 12h5v5h-5z",
  ungroup: "M3 3h8v8H3zM13 13h8v8h-8z",
  distributeH: "M4 3v18M20 3v18M9 7h6v10H9z",
  distributeV: "M3 4h18M3 20h18M7 9h10v6H7z",
  duplicate: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6",
} as const;

const hasElement = computed(() => props.selectionCount >= 1);
const multi = computed(() => props.selectionCount >= 2);
const alignTo = ref<"scene" | "selection">("selection");
const effectiveAlignTo = computed(() => (multi.value ? alignTo.value : "scene"));

const ORDERS: ElementOrderAction[] = ["front", "forward", "backward", "back"];
const ALIGNS: ElementAlign[] = ["left", "centerH", "right", "top", "middleV", "bottom"];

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
      <button type="button" class="tool" :aria-pressed="backdropOpen === true" :aria-expanded="backdropOpen === true" data-testid="tool-backdrop" :title="t('app.backdrop.hint')" @click="emit('toggleBackdrop')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.backdrop" /></svg>
        <span>{{ t("app.backdrop") }}</span>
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
    <h3 class="tool-heading">{{ t("app.tools.group.element") }}</h3>
    <div class="tool-grid">
      <button type="button" class="tool" :disabled="!hasElement" data-testid="element-duplicate" :title="t('app.elementDuplicateHint')" @click="emit('duplicate')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.duplicate" /></svg>
        <span>{{ t("app.elementDuplicate") }}</span>
      </button>
      <button type="button" class="tool danger" :disabled="!hasElement" data-testid="element-delete" :title="t('app.elementDelete')" @click="emit('delete')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.trash" /></svg>
        <span>{{ t("app.elementDelete") }}</span>
      </button>
    </div>

    <div class="tool-grid group-tools">
      <button type="button" class="tool" :disabled="!canGroup" data-testid="element-group" :title="t('app.groupHint')" @click="emit('group')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.group" /></svg>
        <span>{{ t("app.group") }}</span>
      </button>
      <button type="button" class="tool" :disabled="!canUngroup" data-testid="element-ungroup" :title="t('app.ungroupHint')" @click="emit('ungroup')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.ungroup" /></svg>
        <span>{{ t("app.ungroup") }}</span>
      </button>
    </div>

    <h3 class="tool-heading">{{ t("app.tools.group.order") }}</h3>
    <div class="tool-row" role="group" :aria-label="t('app.tools.group.order')">
      <button
        v-for="a in ORDERS"
        :key="a"
        type="button"
        class="tool icon-only"
        :disabled="!hasElement"
        :data-testid="`order-${a}`"
        :title="t(`app.orderHint.${a}` as const)"
        :aria-label="t(`app.order.${a}` as const)"
        @click="emit('order', a)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON[a]" /></svg>
      </button>
    </div>

    <h3 class="tool-heading">{{ t("app.tools.group.align") }}</h3>
    <div class="tool-row" role="group" :aria-label="t('app.tools.group.align')">
      <button
        v-for="a in ALIGNS"
        :key="a"
        type="button"
        class="tool icon-only"
        :disabled="!hasElement"
        :data-testid="`align-${a}`"
        :title="t(`app.align.${a}` as const)"
        :aria-label="t(`app.align.${a}` as const)"
        @click="emit('align', a, effectiveAlignTo)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON[a]" /></svg>
      </button>
    </div>
    <div v-if="multi" class="tool-row align-options">
      <label class="field inline">
        <span>{{ t("app.alignTo") }}</span>
        <select v-model="alignTo" data-testid="align-to">
          <option value="selection">{{ t("app.alignToSelection") }}</option>
          <option value="scene">{{ t("app.alignToScene") }}</option>
        </select>
      </label>
      <button type="button" class="tool icon-only" :disabled="selectionCount < 3" data-testid="distribute-horizontal" :title="selectionCount < 3 ? t('app.tools.needThree') : t('app.distribute.horizontal')" :aria-label="t('app.distribute.horizontal')" @click="emit('distribute', 'horizontal')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.distributeH" /></svg>
      </button>
      <button type="button" class="tool icon-only" :disabled="selectionCount < 3" data-testid="distribute-vertical" :title="selectionCount < 3 ? t('app.tools.needThree') : t('app.distribute.vertical')" :aria-label="t('app.distribute.vertical')" @click="emit('distribute', 'vertical')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.distributeV" /></svg>
      </button>
    </div>
    <p v-if="canInsert && !hasElement" class="hint" data-testid="tools-need-element">{{ t("app.tools.needElement") }}</p>
    <p v-if="!canInsert" class="hint" data-testid="tools-need-scene">{{ t("app.tools.needScene") }}</p>
  </section>
</template>
