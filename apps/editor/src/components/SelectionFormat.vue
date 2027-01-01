<script setup lang="ts">
import { computed } from "vue";
import type { DesignPack, Scene, SceneElement } from "@pps/model";
import type { Command, ElementStylePatch } from "@pps/editor-core";
import { t } from "../i18n/de";

/** Gemeinsame Formatierung der Elementauswahl: zeigt je Eigenschaft den gemeinsamen Wert oder „gemischt“. */
const props = defineProps<{ scene: Scene; pack: DesignPack; elementIds: string[] }>();
const emit = defineEmits<{ command: [command: Command] }>();

const MIXED = "__mixed__";
const colorTokens = computed(() => Object.keys(props.pack.tokens).filter((k) => k.startsWith("color.")));
const elements = computed(() => props.scene.elements.filter((e) => props.elementIds.includes(e.id)));
const texts = computed(() => elements.value.filter((e): e is Extract<SceneElement, { type: "text" | "markdown" }> => e.type === "text" || e.type === "markdown"));
const shapes = computed(() => elements.value.filter((e): e is Extract<SceneElement, { type: "shape" }> => e.type === "shape"));
const fillable = computed(() => shapes.value.filter((e) => e.shape !== "line" && e.shape !== "arrow"));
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
const height = computed(() => common(elements.value.map((e) => e.rect.height), 0));

function apply(patch: ElementStylePatch): void {
  emit("command", { type: "SetElementsStyle", sceneId: props.scene.id, elementIds: [...props.elementIds], patch });
}
const value = (e: Event): string => (e.target as HTMLInputElement | HTMLSelectElement).value;
const tokenOrNull = (e: Event): string | null => value(e) || null;
function number(e: Event): number | undefined {
  const raw = value(e);
  return raw === "" || Number.isNaN(Number(raw)) ? undefined : Number(raw);
}
</script>

<template>
  <section class="format" :aria-label="t('app.format')" data-testid="selection-format">
    <h4>{{ t("app.format") }}</h4>

    <div class="grid4">
      <label class="field">
        <span>{{ t("app.elementWidth") }}</span>
        <input type="number" step="10" min="20" :value="width === MIXED ? '' : width" :placeholder="width === MIXED ? t('app.mixed') : ''" data-testid="fmt-width" @change="(e) => { const v = number(e); if (v !== undefined) apply({ width: v }); }" />
      </label>
      <label class="field">
        <span>{{ t("app.elementHeight") }}</span>
        <input type="number" step="10" min="20" :value="height === MIXED ? '' : height" :placeholder="height === MIXED ? t('app.mixed') : ''" data-testid="fmt-height" @change="(e) => { const v = number(e); if (v !== undefined) apply({ height: v }); }" />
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
      <label class="field">
        <span>{{ t("app.textColor") }}</span>
        <select :value="textColor" data-testid="fmt-text-color" @change="apply({ colorToken: tokenOrNull($event) })">
          <option v-if="textColor === MIXED" :value="MIXED" disabled>{{ t("app.mixed") }}</option>
          <option value="">{{ t("app.textColorRole") }}</option>
          <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
        </select>
      </label>
    </template>

    <template v-if="shapes.length > 0">
      <label v-if="fillable.length > 0" class="field">
        <span>{{ t("app.shapeFill") }}</span>
        <select :value="fill" data-testid="fmt-fill" @change="apply({ fillToken: tokenOrNull($event) })">
          <option v-if="fill === MIXED" :value="MIXED" disabled>{{ t("app.mixed") }}</option>
          <option value="">{{ t("app.shapeNone") }}</option>
          <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ t("app.shapeStroke") }}</span>
        <select :value="stroke" data-testid="fmt-stroke" @change="apply({ strokeToken: tokenOrNull($event) })">
          <option v-if="stroke === MIXED" :value="MIXED" disabled>{{ t("app.mixed") }}</option>
          <option value="">{{ t("app.shapeNone") }}</option>
          <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ t("app.shapeStrokeWidth") }}</span>
        <input type="number" min="0" max="64" step="1" :value="strokeWidth === MIXED ? '' : strokeWidth" :placeholder="strokeWidth === MIXED ? t('app.mixed') : ''" data-testid="fmt-stroke-width" @change="(e) => { const v = number(e); if (v !== undefined) apply({ strokeWidth: v }); }" />
      </label>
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
