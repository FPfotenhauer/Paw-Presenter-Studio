<script setup lang="ts">
import { computed } from "vue";
import type { PresentationDocument, Scene } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; scene: Scene }>();
const emit = defineEmits<{ command: [command: Command] }>();

const nav = computed(() => props.document.navigation);
const size = computed(() => props.document.size);
const index = computed(() => (nav.value.mode === "board" ? -1 : nav.value.instances.findIndex((i) => i.sceneId === props.scene.id)));
const total = computed(() => (nav.value.mode === "board" ? 0 : nav.value.instances.length));
const placements = computed(() => (nav.value.mode === "board" ? nav.value.placements.filter((p) => p.sceneId === props.scene.id) : []));
const station = computed(() => {
  const s = nav.value;
  if (s.mode !== "scroll") return undefined;
  const inst = s.instances.find((i) => i.sceneId === props.scene.id);
  return inst ? s.timeline?.stations.find((st) => st.instanceId === inst.id) : undefined;
});

function num(event: Event): number {
  return Number((event.target as HTMLInputElement).value);
}
function move(placementId: string, x: number, y: number): void {
  emit("command", { type: "MoveBoardPlacement", placementId, x, y });
}
/** Breite/Höhe ändern die Skalierung; das Seitenverhältnis der Szene bleibt erhalten. */
function scale(placementId: string, value: number): void {
  emit("command", { type: "SetBoardPlacementScale", placementId, scale: value });
}
function updateStation(patch: { label?: string; date?: string }): void {
  if (station.value) emit("command", { type: "UpdateTimelineStation", stationId: station.value.id, ...patch });
}
</script>

<template>
  <section class="selected-element" :aria-label="t('app.scenePosition')" data-testid="scene-position">
    <h3>{{ t("app.scenePosition") }}</h3>
    <p v-if="nav.mode === 'slides' && index >= 0" class="hint" data-testid="position-slides">{{ t("app.scenePositionSlides", { n: index + 1, total }) }}</p>
    <template v-else-if="nav.mode === 'scroll'">
      <p v-if="index >= 0" class="hint">{{ t("app.scenePositionScroll", { n: index + 1, total }) }}</p>
      <template v-if="station">
        <label class="field">
          <span>{{ t("app.stationLabel") }}</span>
          <input type="text" :value="station.label" data-testid="pos-station-label" @change="updateStation({ label: ($event.target as HTMLInputElement).value })" />
        </label>
        <label class="field">
          <span>{{ t("app.stationDate") }}</span>
          <input type="text" :value="station.date ?? ''" data-testid="pos-station-date" @change="updateStation({ date: ($event.target as HTMLInputElement).value })" />
        </label>
      </template>
    </template>
    <template v-else-if="nav.mode === 'board'">
      <p class="hint">{{ t("app.placementNote") }}</p>
      <div v-for="p in placements" :key="p.id" class="grid4" :data-placement-id="p.id">
        <label class="field"><span>{{ t("app.placementX") }}</span>
          <input type="number" step="10" :value="p.x" data-testid="pos-x" @change="move(p.id, num($event), p.y)" />
        </label>
        <label class="field"><span>{{ t("app.placementY") }}</span>
          <input type="number" step="10" :value="p.y" data-testid="pos-y" @change="move(p.id, p.x, num($event))" />
        </label>
        <label class="field"><span>{{ t("app.placementWidth") }}</span>
          <input type="number" step="10" min="1" :value="Math.round(size.width * p.scale)" data-testid="pos-w" @change="scale(p.id, num($event) / size.width)" />
        </label>
        <label class="field"><span>{{ t("app.placementHeight") }}</span>
          <input type="number" step="10" min="1" :value="Math.round(size.height * p.scale)" data-testid="pos-h" @change="scale(p.id, num($event) / size.height)" />
        </label>
        <label class="field"><span>{{ t("app.placementScale") }}</span>
          <input type="number" step="0.1" min="0.01" :value="p.scale" data-testid="pos-scale" @change="scale(p.id, num($event))" />
        </label>
      </div>
    </template>
  </section>
</template>
