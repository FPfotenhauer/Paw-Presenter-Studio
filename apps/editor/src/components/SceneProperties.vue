<script setup lang="ts">
import type { Scene } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

defineProps<{ scene: Scene }>();
const emit = defineEmits<{ command: [command: Command] }>();

function text(event: Event): string {
  return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
}
</script>

<template>
  <section class="panel" :aria-label="t('app.scene')">
    <h2>{{ t("app.scene") }}</h2>
    <label class="field">
      <span>{{ t("app.sceneTitle") }}</span>
      <input
        type="text"
        :value="scene.title"
        data-testid="scene-title"
        @change="emit('command', { type: 'SetSceneTitle', sceneId: scene.id, title: text($event) })"
      />
    </label>
    <div v-for="el in scene.elements" :key="el.id" class="element">
      <template v-if="el.type === 'text'">
        <label class="field">
          <span>{{ t("app.elementText") }} ({{ el.style.textRole }})</span>
          <textarea
            rows="2"
            :value="el.content"
            :data-testid="`el-${el.id}`"
            @change="emit('command', { type: 'SetElementText', sceneId: scene.id, elementId: el.id, text: text($event) })"
          />
        </label>
      </template>
      <template v-else-if="el.type === 'markdown'">
        <label class="field">
          <span>{{ t("app.elementMarkdown") }}</span>
          <textarea
            rows="6"
            :value="el.source"
            :data-testid="`el-${el.id}`"
            @change="emit('command', { type: 'SetElementText', sceneId: scene.id, elementId: el.id, text: text($event) })"
          />
          <small class="hint">{{ t("app.markdownHelp") }}</small>
        </label>
      </template>
      <p v-else class="hint">{{ t("app.elementImage", { alt: el.alt }) }}</p>
    </div>
  </section>
</template>
