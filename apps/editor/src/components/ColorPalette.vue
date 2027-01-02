<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { isLiteralColor, STANDARD_PALETTE } from "@pps/model";
import { t } from "../i18n/de";

/**
 * Farbfelder (Radiogruppe mit Pfeiltasten): Farben des Designpakets, optional ergänzt um die feste Standardpalette.
 * Werte sind Token-Schlüssel bzw. `#RRGGBB` der Standardpalette; `""` steht für „keine“ bzw. den Standard (`noneLabel`).
 */
const props = defineProps<{
  label: string;
  tokens: Record<string, string | number>;
  /** Gewählter Wert, `""` = keine/Standard, `null` = gemischt. */
  modelValue: string | null;
  noneLabel: string;
  /** Blendet „keine“ aus (z. B. Linien brauchen eine Kontur). */
  hideNone?: boolean;
  /** Statt „keine“-Feld: Kontrollkästchen neben der Bezeichnung; ohne Haken sind die Farben deaktiviert. */
  toggle?: boolean;
  /** Farbe beim Wiedereinschalten, wenn noch keine gemerkt ist. */
  defaultColor?: string;
  /** Ergänzt die feste Standardpalette (freie Farbwerte, ADR-014). */
  standard?: boolean;
  /** Blendet die Designfarben aus (mit `standard`), z. B. wenn kein Designpaket geladen ist. */
  hideDesign?: boolean;
  testid: string;
}>();
const emit = defineEmits<{ "update:modelValue": [token: string] }>();

const designColors = computed(() => (props.standard && props.hideDesign ? [] : Object.keys(props.tokens).filter((k) => k.startsWith("color."))));
const designOptions = computed(() => [...(props.hideNone || props.toggle ? [] : [""]), ...designColors.value]);
const standardOptions = computed(() => (props.standard ? STANDARD_PALETTE.map((c) => c.value) : []));
const options = computed(() => [...designOptions.value, ...standardOptions.value]);
const groups = computed(() => [
  { id: "design", label: props.standard && designColors.value.length > 0 ? t("app.paletteDesign") : "", items: designOptions.value, offset: 0 },
  ...(standardOptions.value.length > 0 ? [{ id: "standard", label: t("app.paletteStandard"), items: standardOptions.value, offset: designOptions.value.length }] : []),
]);
const tabbable = computed(() => (props.modelValue !== null && options.value.includes(props.modelValue) ? props.modelValue : options.value[0]));

/** Freie Farbe: aktueller Wert, falls er kein Palettenfeld ist (sonst Schwarz als Startwert). */
const customValue = computed(() => (props.modelValue !== null && isLiteralColor(props.modelValue) ? props.modelValue.toLowerCase() : "#000000"));
const customActive = computed(() => props.modelValue !== null && isLiteralColor(props.modelValue) && !standardOptions.value.some((v) => v.toLowerCase() === props.modelValue?.toLowerCase()));
function onCustom(event: Event): void {
  emit("update:modelValue", (event.target as HTMLInputElement).value.toUpperCase());
}

/** Mit Kontrollkästchen: „aus“ heißt keine Farbe; die zuletzt gewählte Farbe kommt beim Einschalten zurück. */
const lastColor = ref<string | undefined>(undefined);
watch(() => props.modelValue, (v) => { if (v) lastColor.value = v; }, { immediate: true });
const enabled = computed(() => !props.toggle || props.modelValue !== "");
const mixed = computed(() => props.modelValue === null);
function onToggle(event: Event): void {
  emit("update:modelValue", (event.target as HTMLInputElement).checked ? (lastColor.value ?? props.defaultColor ?? "#000000") : "");
}

const hex = (token: string): string => (token.startsWith("#") ? token : String(props.tokens[token] ?? "transparent"));
const name = (token: string): string =>
  token === "" ? props.noneLabel : token.startsWith("#") ? (STANDARD_PALETTE.find((c) => c.value === token)?.name ?? token) : token.replace(/^color\./, "");

function move(event: KeyboardEvent, index: number): void {
  const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
  if (step === 0) return;
  event.preventDefault();
  const target = (index + step + options.value.length) % options.value.length;
  const next = options.value[target];
  if (next === undefined) return;
  emit("update:modelValue", next);
  (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>("[role=radio]")[target]?.focus();
}
</script>

<template>
  <div class="field palette-field">
    <span v-if="toggle" class="palette-head">
      <input :id="`${testid}-enabled`" type="checkbox" :checked="modelValue !== '' && !mixed" :indeterminate.prop="mixed" :data-testid="`${testid}-enabled`" @change="onToggle" />
      <label :id="`${testid}-label`" :for="`${testid}-enabled`">{{ label }}<em v-if="mixed" class="mixed"> ({{ t("app.mixed") }})</em></label>
    </span>
    <span v-else :id="`${testid}-label`">{{ label }}<em v-if="mixed" class="mixed"> ({{ t("app.mixed") }})</em></span>
    <div class="palette" :class="{ disabled: !enabled }" role="radiogroup" :aria-labelledby="`${testid}-label`" :aria-disabled="!enabled" :data-testid="testid">
      <template v-for="group in groups" :key="group.id">
        <span v-if="group.label" class="palette-label">{{ group.label }}</span>
        <button
          v-for="(token, i) in group.items"
          :key="token"
          type="button"
          role="radio"
          class="swatch"
          :class="{ none: token === '' }"
          :aria-checked="modelValue === token"
          :disabled="!enabled"
          :aria-label="name(token)"
          :title="name(token)"
          :tabindex="tabbable === token ? 0 : -1"
          :data-testid="`${testid}-${token === '' ? 'none' : token}`"
          :style="token === '' ? undefined : { backgroundColor: hex(token) }"
          @click="emit('update:modelValue', token)"
          @keydown="move($event, group.offset + i)"
        ></button>
      </template>
      <label v-if="standard" class="swatch custom-color" :class="{ active: customActive }" :title="t('app.paletteCustom')">
        <input type="color" :disabled="!enabled" :value="customValue" :aria-label="t('app.paletteCustom')" :data-testid="`${testid}-custom`" @change="onCustom" />
      </label>
    </div>
  </div>
</template>
