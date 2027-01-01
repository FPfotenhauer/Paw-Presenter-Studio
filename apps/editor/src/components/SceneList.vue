<script setup lang="ts">
import { computed } from "vue";
import type { PresentationDocument } from "@pps/model";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; selectedSceneId: string | undefined }>();
const emit = defineEmits<{ select: [sceneId: string | undefined]; add: [] }>();

const titles = computed(() => new Map(props.document.scenes.map((s) => [s.id, s.title])));
const sceneIds = computed(() => {
  const nav = props.document.navigation;
  return nav.mode === "board" ? nav.placements.map((p) => p.sceneId) : nav.instances.map((i) => i.sceneId);
});
</script>

<template>
  <nav class="section-list" :aria-label="t('app.sections')" data-testid="scene-list">
    <section class="section-block">
      <h3>
        <button
          type="button"
          class="link"
          data-testid="presentation-link"
          :aria-current="selectedSceneId === undefined ? 'true' : undefined"
          @click="emit('select', undefined)"
        >
          {{ document.title }}
        </button>
      </h3>
      <ol>
        <li v-for="(id, i) in sceneIds" :key="`${id}-${i}`">
          <button type="button" class="scene-btn" :aria-current="id === selectedSceneId ? 'true' : undefined" @click="emit('select', id)">
            {{ titles.get(id) ?? id }}
          </button>
        </li>
      </ol>
      <button type="button" class="btn small" data-testid="add-scene" @click="emit('add')">+ {{ t("app.addScene") }}</button>
    </section>
  </nav>
</template>
