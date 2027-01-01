<script setup lang="ts">
import { t } from "../i18n/de";

defineProps<{ canAddScene: boolean; canInsert: boolean }>();
const emit = defineEmits<{
  addScene: [];
  insert: [kind: "text" | "markdown" | "image"];
}>();
</script>

<template>
  <section class="panel tools" role="group" :aria-label="t('app.tools.insert')">
    <h2>{{ t("app.tools.insert") }}</h2>
    <div class="tool-list">
      <button type="button" class="btn" :disabled="!canAddScene" data-testid="toolbar-add-scene" @click="emit('addScene')">+ {{ t("app.addScene") }}</button>
      <button type="button" class="btn" :disabled="!canInsert" data-testid="insert-text" @click="emit('insert', 'text')">+ {{ t("app.insertText") }}</button>
      <button type="button" class="btn" :disabled="!canInsert" data-testid="insert-markdown" @click="emit('insert', 'markdown')">+ {{ t("app.insertMarkdown") }}</button>
      <button type="button" class="btn" :disabled="!canInsert" data-testid="insert-image" @click="emit('insert', 'image')">+ {{ t("app.insertImage") }}</button>
    </div>
  </section>
</template>
