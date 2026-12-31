<script setup lang="ts">
import { nextTick, ref } from "vue";
import type { EditorMode } from "../stores/project";
import { t } from "../i18n/de";

defineProps<{ mode: EditorMode; canAddScene: boolean; projectTitle: string; dirty: boolean }>();
const emit = defineEmits<{
  new: [];
  open: [];
  save: [];
  sample: [];
  mode: [mode: EditorMode];
  addScene: [];
  export: [];
}>();

const root = ref<HTMLElement | null>(null);

function buttons(): HTMLButtonElement[] {
  return [...(root.value?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
}

/** Rollender Tabindex nach dem WAI-ARIA-Toolbar-Muster: Tab betritt/verlässt die Leiste, Pfeile bewegen darin. */
function setActive(target: HTMLButtonElement | undefined): void {
  for (const b of root.value?.querySelectorAll<HTMLButtonElement>("button") ?? []) b.tabIndex = b === target ? 0 : -1;
}

function onKey(e: KeyboardEvent): void {
  const list = buttons();
  const i = list.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  let next: number | undefined;
  if (e.key === "ArrowRight") next = (i + 1) % list.length;
  else if (e.key === "ArrowLeft") next = (i - 1 + list.length) % list.length;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = list.length - 1;
  if (next === undefined) return;
  e.preventDefault();
  list[next]?.focus();
}

function onFocusIn(e: FocusEvent): void {
  if (e.target instanceof HTMLButtonElement) setActive(e.target);
}

void nextTick(() => setActive(buttons()[0]));
</script>

<template>
  <div ref="root" class="toolbar" role="toolbar" :aria-label="t('app.toolbar')" data-testid="toolbar" @keydown="onKey" @focusin="onFocusIn">
    <h1 class="brand">Paw-Presenter-Studio</h1>
    <div class="tool-group" role="group" :aria-label="t('app.group.file')">
      <button type="button" class="btn" data-testid="new" @click="emit('new')">{{ t("app.new") }}</button>
      <button type="button" class="btn" data-testid="open" @click="emit('open')">{{ t("app.open") }}</button>
      <button type="button" class="btn" data-testid="save" @click="emit('save')">{{ t("app.save") }}</button>
      <button type="button" class="btn" data-testid="load-sample" @click="emit('sample')">{{ t("app.sample") }}</button>
    </div>
    <div class="tool-group" role="group" :aria-label="t('app.group.view')">
      <button type="button" class="btn" :aria-pressed="mode === 'edit'" data-testid="mode-edit" @click="emit('mode', 'edit')">{{ t("app.edit") }}</button>
      <button type="button" class="btn" :aria-pressed="mode === 'preview'" data-testid="mode-preview" @click="emit('mode', 'preview')">{{ t("app.preview") }}</button>
    </div>
    <div class="tool-group" role="group" :aria-label="t('app.group.insert')">
      <button type="button" class="btn" :disabled="!canAddScene || mode !== 'edit'" data-testid="toolbar-add-scene" @click="emit('addScene')">+ {{ t("app.addScene") }}</button>
    </div>
    <div class="tool-group" role="group" :aria-label="t('app.group.export')">
      <button type="button" class="btn primary" data-testid="export" @click="emit('export')">{{ t("app.export") }}</button>
    </div>
    <span class="project-name" data-testid="project-name">
      {{ t("app.projectTitle", { title: projectTitle }) }}<em v-if="dirty" class="dirty"> · {{ t("app.unsaved") }}</em>
    </span>
  </div>
</template>
