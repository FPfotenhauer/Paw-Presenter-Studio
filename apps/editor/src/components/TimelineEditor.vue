<script setup lang="ts">
import type { ScrollSection } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

const props = defineProps<{ section: ScrollSection }>();
const emit = defineEmits<{ command: [command: Command] }>();

function value(event: Event): string {
  return (event.target as HTMLInputElement).value;
}
function update(stationId: string, patch: { label?: string; date?: string }): void {
  emit("command", { type: "UpdateTimelineStation", sectionId: props.section.id, stationId, ...patch });
}
</script>

<template>
  <section v-if="section.timeline" class="panel" :aria-label="t('app.timeline')">
    <h2>{{ t("app.timeline") }}</h2>
    <ol class="stations" data-testid="stations">
      <li v-for="(st, i) in section.timeline.stations" :key="st.id" class="station" :data-station-id="st.id">
        <label class="field">
          <span>{{ t("app.stationLabel") }}</span>
          <input type="text" :value="st.label" :data-testid="`station-label-${st.id}`" @change="update(st.id, { label: value($event) })" />
        </label>
        <label class="field">
          <span>{{ t("app.stationDate") }}</span>
          <input type="text" :value="st.date ?? ''" @change="update(st.id, { date: value($event) })" />
        </label>
        <div class="row">
          <button type="button" class="btn small" :disabled="i === 0" :data-testid="`station-up-${st.id}`" @click="emit('command', { type: 'MoveTimelineStation', sectionId: section.id, stationId: st.id, delta: -1 })">
            ↑ {{ t("app.moveUp") }}
          </button>
          <button type="button" class="btn small" :disabled="i === section.timeline.stations.length - 1" @click="emit('command', { type: 'MoveTimelineStation', sectionId: section.id, stationId: st.id, delta: 1 })">
            ↓ {{ t("app.moveDown") }}
          </button>
          <button type="button" class="btn small" @click="emit('command', { type: 'RemoveTimelineStation', sectionId: section.id, stationId: st.id })">
            {{ t("app.remove") }}
          </button>
        </div>
      </li>
    </ol>
  </section>
</template>
