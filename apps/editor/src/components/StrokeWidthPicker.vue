<script setup lang="ts">
import { computed } from "vue";
import { t } from "../i18n/de";

/** Konturstärke: Linienmuster mit üblichen Stärken plus Zahlenfeld für Zwischenwerte. */
const props = defineProps<{ label: string; modelValue: number | null; testid: string; allowZero?: boolean }>();
const emit = defineEmits<{ "update:modelValue": [width: number] }>();

const PRESETS = [1, 2, 4, 8, 12, 16] as const;
const presets = computed(() => (props.allowZero ? [0, ...PRESETS] : [...PRESETS]));

function onNumber(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  const n = Number(raw);
  if (raw !== "" && Number.isFinite(n)) emit("update:modelValue", Math.min(64, Math.max(0, Math.round(n))));
}
</script>

<template>
  <div class="field stroke-field">
    <span :id="`${testid}-label`">{{ label }}<em v-if="modelValue === null" class="mixed"> ({{ t("app.mixed") }})</em></span>
    <div class="widths" role="group" :aria-labelledby="`${testid}-label`" :data-testid="testid">
      <button
        v-for="w in presets"
        :key="w"
        type="button"
        class="width-btn"
        :aria-pressed="modelValue === w"
        :aria-label="t('app.strokeWidthValue', { width: w })"
        :title="t('app.strokeWidthValue', { width: w })"
        :data-testid="`${testid}-${w}`"
        @click="emit('update:modelValue', w)"
      >
        <svg viewBox="0 0 40 16" aria-hidden="true">
          <line v-if="w > 0" x1="3" x2="37" y1="8" y2="8" stroke="currentColor" :stroke-width="w" />
          <path v-else d="M5 13L35 3" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3" />
        </svg>
      </button>
      <input
        type="number"
        min="0"
        max="64"
        step="1"
        class="width-input"
        :aria-label="label"
        :value="modelValue === null ? '' : modelValue"
        :placeholder="modelValue === null ? t('app.mixed') : ''"
        :data-testid="`${testid}-value`"
        @change="onNumber"
      />
    </div>
  </div>
</template>
