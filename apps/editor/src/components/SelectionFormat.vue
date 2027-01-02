<script setup lang="ts">
import { computed } from "vue";
import type { DesignPack, Scene, SceneElement } from "@pps/model";
import type { Command, ElementStylePatch } from "@pps/editor-core";
import { NEUTRAL_PACK_ID } from "@pps/design";
import { t } from "../i18n/de";
import ColorPalette from "./ColorPalette.vue";
import StrokeWidthPicker from "./StrokeWidthPicker.vue";

/** Gemeinsame Formatierung der Elementauswahl: zeigt je Eigenschaft den gemeinsamen Wert oder „gemischt“. */
const props = defineProps<{ scene: Scene; pack: DesignPack; elementIds: string[]; hideSize?: boolean }>();
const emit = defineEmits<{ command: [command: Command] }>();

const neutralPack = computed(() => props.pack.id === NEUTRAL_PACK_ID);
const MIXED = "__mixed__";
const elements = computed(() => props.scene.elements.filter((e) => props.elementIds.includes(e.id)));
const texts = computed(() => elements.value.filter((e): e is Extract<SceneElement, { type: "text" | "markdown" }> => e.type === "text" || e.type === "markdown"));
const shapes = computed(() => elements.value.filter((e): e is Extract<SceneElement, { type: "shape" }> => e.type === "shape"));
const fillable = computed(() => shapes.value.filter((e) => e.shape !== "line" && e.shape !== "arrow"));
const onlyLines = computed(() => shapes.value.length > 0 && shapes.value.every((e) => e.shape === "line" || e.shape === "arrow"));
const images = computed(() => elements.value.filter((e): e is Extract<SceneElement, { type: "image" }> => e.type === "image"));

/** Gemeinsamer Wert, sonst MIXED. */
function common<T extends string | number>(values: T[], none: T): T | typeof MIXED {
  const first = values[0] ?? none;
  return values.every((v) => v === first) ? first : MIXED;
}

const role = computed(() => common(texts.value.map((e) => e.style.textRole), ""));
const textColor = computed(() => common(texts.value.map((e) => e.style.colorToken ?? ""), ""));
const fill = computed(() => common(fillable.value.map((e) => e.fillToken ?? ""), ""));
const stroke = computed(() => common(shapes.value.map((e) => e.strokeToken ?? ""), ""));
const strokeWidth = computed(() => common(shapes.value.map((e) => e.strokeWidth), 0));
const fit = computed(() => common(images.value.map((e) => e.fit), "contain"));
const width = computed(() => common(elements.value.map((e) => e.rect.width), 0));
const rotation = computed(() => common(elements.value.map((e) => e.rotation ?? 0), 0));
const height = computed(() => common(elements.value.map((e) => e.rect.height), 0));

function apply(patch: ElementStylePatch): void {
  emit("command", { type: "SetElementsStyle", sceneId: props.scene.id, elementIds: [...props.elementIds], patch });
}
const value = (e: Event): string => (e.target as HTMLInputElement | HTMLSelectElement).value;
function number(e: Event): number | undefined {
  const raw = value(e);
  return raw === "" || Number.isNaN(Number(raw)) ? undefined : Number(raw);
}
</script>

<template>
  <section class="format" :aria-label="t('app.format')" data-testid="selection-format">
    <div v-if="!hideSize" class="grid4">
      <label class="field">
        <span>{{ t("app.elementWidth") }}</span>
        <input type="number" step="10" min="20" :value="width === MIXED ? '' : width" :placeholder="width === MIXED ? t('app.mixed') : ''" data-testid="fmt-width" @change="(e) => { const v = number(e); if (v !== undefined) apply({ width: v }); }" />
      </label>
      <label class="field">
        <span>{{ t("app.elementHeight") }}</span>
        <input type="number" step="10" min="20" :value="height === MIXED ? '' : height" :placeholder="height === MIXED ? t('app.mixed') : ''" data-testid="fmt-height" @change="(e) => { const v = number(e); if (v !== undefined) apply({ height: v }); }" />
      </label>
      <label class="field">
        <span>{{ t("app.elementRotation") }}</span>
        <input type="number" step="5" :value="rotation === MIXED ? '' : rotation" :placeholder="rotation === MIXED ? t('app.mixed') : ''" data-testid="fmt-rotation" @change="(e) => { const v = number(e); if (v !== undefined) apply({ rotation: v }); }" />
      </label>
    </div>

    <template v-if="texts.length > 0">
      <label class="field">
        <span>{{ t("app.elementRole") }}</span>
        <select :value="role" data-testid="fmt-role" @change="apply({ textRole: value($event) })">
          <option v-if="role === MIXED" :value="MIXED" disabled>{{ t("app.mixed") }}</option>
          <option v-for="(_, r) in pack.textRoles" :key="r" :value="r">{{ r }}</option>
        </select>
      </label>
      <ColorPalette :label="t('app.textColor')" :tokens="pack.tokens" :model-value="textColor === MIXED ? null : textColor" :none-label="t('app.textColorRole')" testid="fmt-text-color" @update:model-value="(tok) => apply({ colorToken: tok || null })" />
    </template>

    <template v-if="shapes.length > 0">
      <ColorPalette v-if="fillable.length > 0" toggle default-color="#0070C0" :label="t('app.shapeFill')" :tokens="pack.tokens" :model-value="fill === MIXED ? null : fill" :none-label="t('app.shapeNone')" standard :hide-design="neutralPack" testid="fmt-fill" @update:model-value="(tok) => apply({ fillToken: tok || null })" />
      <ColorPalette :label="t('app.shapeStroke')" :toggle="!onlyLines" default-color="#000000" :tokens="pack.tokens" :model-value="stroke === MIXED ? null : stroke" :none-label="t('app.shapeNone')" :hide-none="onlyLines" standard :hide-design="neutralPack" testid="fmt-stroke" @update:model-value="(tok) => apply({ strokeToken: tok || null })" />
      <StrokeWidthPicker :label="t('app.shapeStrokeWidth')" :model-value="strokeWidth === MIXED ? null : strokeWidth" :allow-zero="!onlyLines" testid="fmt-stroke-width" @update:model-value="(w) => apply({ strokeWidth: w })" />
    </template>

    <label v-if="images.length > 0" class="field">
      <span>{{ t("app.elementFit") }}</span>
      <select :value="fit" data-testid="fmt-fit" @change="apply({ fit: value($event) as 'contain' | 'cover' })">
        <option v-if="fit === MIXED" :value="MIXED" disabled>{{ t("app.mixed") }}</option>
        <option value="contain">{{ t("app.elementFitContain") }}</option>
        <option value="cover">{{ t("app.elementFitCover") }}</option>
      </select>
    </label>
  </section>
</template>
