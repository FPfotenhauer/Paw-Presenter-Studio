<script setup lang="ts">
import { computed } from "vue";
import type { PresentationDocument, Section } from "@pps/model";
import { t } from "../i18n/de";

const props = defineProps<{
  document: PresentationDocument;
  selectedSectionId: string;
  selectedSceneId: string | undefined;
}>();
const emit = defineEmits<{ select: [sectionId: string, sceneId: string | undefined]; add: [sectionId: string] }>();

const titles = computed(() => new Map(props.document.scenes.map((s) => [s.id, s.title])));

function sceneIds(section: Section): string[] {
  return section.mode === "board" ? section.placements.map((p) => p.sceneId) : section.instances.map((i) => i.sceneId);
}
</script>

<template>
  <nav class="section-list" :aria-label="t('app.sections')">
    <section v-for="section in document.sections" :key="section.id" class="section-block" :data-section-id="section.id">
      <h3>
        <button
          type="button"
          class="link"
          :aria-current="section.id === selectedSectionId && !selectedSceneId ? 'true' : undefined"
          @click="emit('select', section.id, sceneIds(section)[0])"
        >
          {{ section.title }}
        </button>
        <span class="mode" :data-mode="section.mode">{{ t(`app.mode.${section.mode}` as const) }}</span>
      </h3>
      <ol>
        <li v-for="(id, i) in sceneIds(section)" :key="`${id}-${i}`">
          <button
            type="button"
            class="scene-btn"
            :aria-current="section.id === selectedSectionId && id === selectedSceneId ? 'true' : undefined"
            @click="emit('select', section.id, id)"
          >
            {{ titles.get(id) ?? id }}
          </button>
        </li>
      </ol>
      <button type="button" class="btn small" :data-testid="`add-scene-${section.id}`" @click="emit('add', section.id)">
        + {{ t("app.addScene") }}
      </button>
    </section>
  </nav>
</template>
