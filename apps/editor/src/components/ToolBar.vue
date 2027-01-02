<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import type { EditorMode } from "../stores/project";
import { t } from "../i18n/de";
import IconButton from "./IconButton.vue";
import { useTheme } from "../theme-state";
import { formatTime, type AutosaveState } from "../stores/project";

const { preference: themePref, cycle: cycleTheme } = useTheme();
const themeLabel = computed(() => t(`app.theme.${themePref.value}`));

defineProps<{ mode: EditorMode; projectTitle: string; dirty: boolean; undoTitle?: string | undefined; redoTitle?: string | undefined; autosave?: AutosaveState }>();
const emit = defineEmits<{
  new: [];
  open: [];
  save: [];
  sample: [];
  mode: [mode: EditorMode];
  export: [];
  undo: [];
  redo: [];
}>();

/** Feather-artige Linienicons (24×24). */
const ICON = {
  new: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M12 18v-6", "M9 15h6"],
  open: ["M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"],
  save: ["M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z", "M17 21v-8H7v8", "M7 3v5h8"],
  sample: ["M12 2l3 7h7l-5.5 4.5 2 7L12 16l-6.5 4.5 2-7L2 9h7z"],
  edit: ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"],
  preview: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z", "M10 8l6 4-6 4z"],
  export: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M7 10l5 5 5-5", "M12 15V3"],
} as const;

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
      <IconButton data-testid="new" :label="t('app.new')" :paths="ICON.new" @click="emit('new')" />
      <IconButton data-testid="open" :label="t('app.open')" :paths="ICON.open" @click="emit('open')" />
      <IconButton data-testid="save" :label="t('app.save')" :paths="ICON.save" @click="emit('save')" />
      <IconButton data-testid="load-sample" :label="t('app.sample')" :paths="ICON.sample" @click="emit('sample')" />
    </div>
    <div class="tool-group" role="group" :aria-label="t('app.group.history')">
      <button type="button" class="btn icon-btn" :disabled="!undoTitle || mode !== 'edit'" data-testid="undo" :aria-label="undoTitle ?? t('app.undo')" :title="undoTitle ?? t('app.undo')" @click="emit('undo')">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-15-6.7L3 13" /></svg>
      </button>
      <button type="button" class="btn icon-btn" :disabled="!redoTitle || mode !== 'edit'" data-testid="redo" :aria-label="redoTitle ?? t('app.redo')" :title="redoTitle ?? t('app.redo')" @click="emit('redo')">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 15-6.7L21 13" /></svg>
      </button>
    </div>
    <div class="tool-group" role="group" :aria-label="t('app.group.view')">
      <IconButton data-testid="mode-edit" :label="t('app.edit')" :paths="ICON.edit" :pressed="mode === 'edit'" @click="emit('mode', 'edit')" />
      <IconButton data-testid="mode-preview" :label="t('app.preview')" :paths="ICON.preview" :pressed="mode === 'preview'" @click="emit('mode', 'preview')" />
    </div>
    <div class="tool-group" role="group" :aria-label="t('app.group.export')">
      <IconButton data-testid="export" primary :label="t('app.export')" :paths="ICON.export" @click="emit('export')" />
    </div>
    <span
      v-if="autosave && autosave.status !== 'idle'"
      class="autosave"
      :class="autosave.status"
      :role="autosave.status === 'error' ? 'alert' : 'status'"
      :title="t('app.autosave.label')"
      data-testid="autosave-status"
    >
      <template v-if="autosave.status === 'pending'">{{ t("app.autosave.pending") }}</template>
      <template v-else-if="autosave.status === 'saving'">{{ t("app.autosave.saving") }}</template>
      <template v-else-if="autosave.status === 'saved'">{{ t("app.autosave.saved", { time: formatTime(autosave.savedAt) }) }}</template>
      <template v-else-if="autosave.status === 'error'">{{ t(`app.autosave.error.${autosave.reason}` as const) }}</template>
    </span>
    <span class="project-name" data-testid="project-name">
      {{ t("app.projectTitle", { title: projectTitle }) }}<em v-if="dirty" class="dirty"> · {{ t("app.unsaved") }}</em>
    </span>
    <button type="button" class="btn icon-btn" data-testid="theme-toggle" :aria-label="themeLabel" :title="themeLabel" @click="cycleTheme">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <template v-if="themePref === 'light'">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
        </template>
        <path v-else-if="themePref === 'dark'" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        <template v-else>
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <path d="M8 21h8M12 17v4" />
        </template>
      </svg>
    </button>
  </div>
</template>
