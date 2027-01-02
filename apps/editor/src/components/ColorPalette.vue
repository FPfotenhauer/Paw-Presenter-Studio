<script setup lang="ts">
import { computed } from "vue";
import { t } from "../i18n/de";

/**
 * Farbfelder aus der Palette des Designpakets (Radiogruppe mit Pfeiltasten).
 * Werte sind Token-Schlüssel; `""` steht für „keine“ bzw. den Standard (`noneLabel`).
 */
const props = defineProps<{
  label: string;
  tokens: Record<string, string | number>;
  /** Gewählter Token, `""` = keine/Standard, `null` = gemischt. */
  modelValue: string | null;
  noneLabel: string;
  /** Blendet „keine“ aus (z. B. Linien brauchen eine Kontur). */
  hideNone?: boolean;
  testid: string;
}>();
const emit = defineEmits<{ "update:modelValue": [token: string] }>();

const colorKeys = computed(() => Object.keys(props.tokens).filter((k) => k.startsWith("color.")));
const options = computed(() => [...(props.hideNone ? [] : [""]), ...colorKeys.value]);
const current = computed(() => props.modelValue);
const tabbable = computed(() => (current.value !== null && options.value.includes(current.value) ? current.value : options.value[0]));

const hex = (token: string): string => String(props.tokens[token] ?? "transparent");
const name = (token: string): string => (token === "" ? props.noneLabel : token.replace(/^color\./, ""));

function move(event: KeyboardEvent, index: number): void {
  const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
  if (step === 0) return;
  event.preventDefault();
  const next = options.value[(index + step + options.value.length) % options.value.length];
  if (next === undefined) return;
  emit("update:modelValue", next);
  (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>("[role=radio]")[(index + step + options.value.length) % options.value.length]?.focus();
}
</script>

<template>
  <div class="field palette-field">
    <span :id="`${testid}-label`">{{ label }}<em v-if="modelValue === null" class="mixed"> ({{ t("app.mixed") }})</em></span>
    <div class="palette" role="radiogroup" :aria-labelledby="`${testid}-label`" :data-testid="testid">
      <button
        v-for="(token, i) in options"
        :key="token"
        type="button"
        role="radio"
        class="swatch"
        :class="{ none: token === '' }"
        :aria-checked="current === token"
        :aria-label="name(token)"
        :title="name(token)"
        :tabindex="tabbable === token ? 0 : -1"
        :data-testid="`${testid}-${token === '' ? 'none' : token}`"
        :style="token === '' ? undefined : { backgroundColor: hex(token) }"
        @click="emit('update:modelValue', token)"
        @keydown="move($event, i)"
      ></button>
    </div>
  </div>
</template>
