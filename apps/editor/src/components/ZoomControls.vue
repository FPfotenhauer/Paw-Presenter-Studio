<script setup lang="ts">
import { nextZoom, ZOOM_MAX, ZOOM_MIN, zoomFromPercent, type ZoomSetting } from "../zoom";
import { t } from "../i18n/de";

/** Zoom der Szenenansicht in der Fußzeile; `shown` ist der tatsächlich angezeigte Maßstab. */
const props = defineProps<{ zoom: ZoomSetting; shown: number }>();
const emit = defineEmits<{ "update:zoom": [zoom: ZoomSetting] }>();

function step(direction: 1 | -1): void {
  const next = nextZoom(props.shown, direction);
  if (next !== undefined) emit("update:zoom", next);
}
/** Eingetippter Prozentwert; bei ungültiger Eingabe zeigt das Feld wieder den aktuellen Wert. */
function typed(event: Event): void {
  const input = event.target as HTMLInputElement;
  const value = zoomFromPercent(input.value);
  if (value === undefined) input.value = String(Math.round(props.shown * 100));
  else emit("update:zoom", value);
}
</script>

<template>
  <div class="scene-zoom" role="group" :aria-label="t('app.zoom')" data-testid="scene-zoom">
    <button type="button" class="btn small" :disabled="shown <= ZOOM_MIN" :title="t('app.zoomOut')" :aria-label="t('app.zoomOut')" data-testid="zoom-out" @click="step(-1)">−</button>
    <label class="zoom-value">
      <input type="text" inputmode="numeric" :value="Math.round(shown * 100)" :aria-label="t('app.zoomValue')" data-testid="zoom-value" @change="typed" @keydown.enter="typed" />
      <span aria-hidden="true">%</span>
    </label>
    <button type="button" class="btn small" :disabled="shown >= ZOOM_MAX" :title="t('app.zoomIn')" :aria-label="t('app.zoomIn')" data-testid="zoom-in" @click="step(1)">+</button>
    <button type="button" class="btn small" :aria-pressed="zoom === 1" data-testid="zoom-100" @click="emit('update:zoom', 1)">100 %</button>
    <button type="button" class="btn small" :aria-pressed="zoom === 'width'" :title="t('app.zoomWidthHint')" data-testid="zoom-width" @click="emit('update:zoom', 'width')">{{ t("app.zoomWidth") }}</button>
    <button type="button" class="btn small" :aria-pressed="zoom === 'fit'" :title="t('app.zoomFitHint')" data-testid="zoom-fit" @click="emit('update:zoom', 'fit')">{{ t("app.zoomFit") }}</button>
  </div>
</template>
