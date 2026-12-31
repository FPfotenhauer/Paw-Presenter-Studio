<script setup lang="ts">
import { computed } from "vue";
import type { BoardSection, PresentationDocument } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

const props = defineProps<{ section: BoardSection; document: PresentationDocument }>();
const emit = defineEmits<{ command: [command: Command] }>();

const titles = computed(() => new Map(props.document.scenes.map((s) => [s.id, s.title])));
const focusById = computed(() => new Map(props.section.focusPoints.map((f) => [f.id, f])));

function num(event: Event): number {
  return Number((event.target as HTMLInputElement).value);
}
function str(event: Event): string {
  return (event.target as HTMLInputElement).value;
}
</script>

<template>
  <section class="panel" :aria-label="t('app.board')">
    <h2>{{ t("app.board") }}</h2>
    <fieldset v-for="p in section.placements" :key="p.id" class="grid" :data-placement-id="p.id">
      <legend>{{ titles.get(p.sceneId) ?? p.sceneId }}</legend>
      <label class="field"><span>{{ t("app.placementX") }}</span>
        <input type="number" step="10" :value="p.x" :data-testid="`pl-x-${p.id}`" @change="emit('command', { type: 'MoveBoardPlacement', sectionId: section.id, placementId: p.id, x: num($event), y: p.y })" />
      </label>
      <label class="field"><span>{{ t("app.placementY") }}</span>
        <input type="number" step="10" :value="p.y" :data-testid="`pl-y-${p.id}`" @change="emit('command', { type: 'MoveBoardPlacement', sectionId: section.id, placementId: p.id, x: p.x, y: num($event) })" />
      </label>
      <label class="field"><span>{{ t("app.placementScale") }}</span>
        <input type="number" step="0.1" min="0.01" :value="p.scale" @change="emit('command', { type: 'SetBoardPlacementScale', sectionId: section.id, placementId: p.id, scale: num($event) })" />
      </label>
    </fieldset>
    <h3>{{ t("app.focusPoints") }}</h3>
    <ol class="stations">
      <li v-for="id in section.path" :key="id">
        <fieldset v-if="focusById.get(id)" class="grid" :data-focus-id="id">
          <legend>{{ focusById.get(id)?.label }}</legend>
          <label class="field"><span>{{ t("app.focusLabel") }}</span>
            <input type="text" :value="focusById.get(id)?.label" @change="emit('command', { type: 'UpdateFocusPoint', sectionId: section.id, focusPointId: id, patch: { label: str($event) } })" />
          </label>
          <label class="field"><span>{{ t("app.focusCenterX") }}</span>
            <input type="number" step="10" :value="focusById.get(id)?.centerX" @change="emit('command', { type: 'UpdateFocusPoint', sectionId: section.id, focusPointId: id, patch: { centerX: num($event) } })" />
          </label>
          <label class="field"><span>{{ t("app.focusCenterY") }}</span>
            <input type="number" step="10" :value="focusById.get(id)?.centerY" @change="emit('command', { type: 'UpdateFocusPoint', sectionId: section.id, focusPointId: id, patch: { centerY: num($event) } })" />
          </label>
          <label class="field"><span>{{ t("app.focusZoom") }}</span>
            <input type="number" step="0.1" min="0.05" :value="focusById.get(id)?.zoomFactor" @change="emit('command', { type: 'UpdateFocusPoint', sectionId: section.id, focusPointId: id, patch: { zoomFactor: num($event) } })" />
          </label>
        </fieldset>
      </li>
    </ol>
  </section>
</template>
