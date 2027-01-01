<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import type { PresentationDocument } from "@pps/model";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; selectedSceneId: string | undefined }>();
const emit = defineEmits<{
  select: [sceneId: string | undefined];
  add: [];
  duplicate: [sceneId: string];
  remove: [sceneId: string];
  move: [sceneId: string, toIndex: number];
}>();

const titles = computed(() => new Map(props.document.scenes.map((s) => [s.id, s.title])));
const sceneIds = computed(() => {
  const nav = props.document.navigation;
  return nav.mode === "board" ? nav.placements.map((p) => p.sceneId) : nav.instances.map((i) => i.sceneId);
});
const selectedIndex = computed(() => (props.selectedSceneId === undefined ? -1 : sceneIds.value.indexOf(props.selectedSceneId)));
const hasSelection = computed(() => selectedIndex.value >= 0);
const titleOf = (id: string): string => titles.value.get(id) ?? id;

// Löschen braucht eine Bestätigung (es gibt noch kein Rückgängig, P-04).
const confirmId = ref<string | undefined>();
function askDelete(id: string): void {
  closeMenu();
  confirmId.value = id;
}
function doDelete(): void {
  const id = confirmId.value;
  confirmId.value = undefined;
  if (id) emit("remove", id);
}

function move(id: string, delta: -1 | 1): void {
  const at = sceneIds.value.indexOf(id);
  const to = at + delta;
  if (at < 0 || to < 0 || to >= sceneIds.value.length) return;
  emit("move", id, to);
  void nextTick(() => listEl.value?.querySelector<HTMLElement>(`[data-scene-id="${CSS.escape(id)}"]`)?.focus());
}

const listEl = ref<HTMLElement | null>(null);

function onItemKey(e: KeyboardEvent, id: string): void {
  if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    e.preventDefault();
    move(id, e.key === "ArrowUp" ? -1 : 1);
  } else if (e.key === "Delete" && !e.altKey && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    askDelete(id);
  } else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    openMenu(id, r.left + 16, r.bottom);
  }
}

// Kontextmenü (Rechtsklick): dieselben Aktionen wie die sichtbaren Schaltflächen, nur als Abkürzung.
const menu = ref<{ id: string; x: number; y: number } | undefined>();
const menuEl = ref<HTMLElement | null>(null);
let returnFocus: HTMLElement | null = null;

function openMenu(id: string, x: number, y: number): void {
  returnFocus = document_activeElement();
  emit("select", id);
  menu.value = { id, x, y };
  void nextTick(() => menuEl.value?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus());
}
function document_activeElement(): HTMLElement | null {
  return globalThis.document.activeElement instanceof HTMLElement ? globalThis.document.activeElement : null;
}
function closeMenu(restoreFocus = false): void {
  menu.value = undefined;
  if (restoreFocus) returnFocus?.focus();
}
function onContext(e: MouseEvent, id: string): void {
  e.preventDefault();
  openMenu(id, e.clientX, e.clientY);
}
function onMenuKey(e: KeyboardEvent): void {
  const items = [...(menuEl.value?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? [])];
  const at = items.indexOf(globalThis.document.activeElement as HTMLElement);
  if (e.key === "Escape") {
    e.preventDefault();
    closeMenu(true);
  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const next = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  } else if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    items[e.key === "Home" ? 0 : items.length - 1]?.focus();
  } else if (e.key === "Tab") {
    closeMenu();
  }
}
function menuAction(action: "duplicate" | "up" | "down" | "delete"): void {
  const id = menu.value?.id;
  if (!id) return;
  closeMenu(action !== "delete");
  if (action === "duplicate") emit("duplicate", id);
  else if (action === "delete") askDelete(id);
  else move(id, action === "up" ? -1 : 1);
}
const menuIndex = computed(() => (menu.value ? sceneIds.value.indexOf(menu.value.id) : -1));

// Umsortieren per Ziehen; Tastatur und Schaltflächen bleiben die gleichwertige Alternative.
const dragId = ref<string | undefined>();
const overIndex = ref<number | undefined>();
function onDragStart(e: DragEvent, id: string): void {
  dragId.value = id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
  }
}
function onDrop(index: number): void {
  const id = dragId.value;
  dragId.value = undefined;
  overIndex.value = undefined;
  if (id !== undefined && sceneIds.value.indexOf(id) !== index) emit("move", id, index);
}
function onDragEnd(): void {
  dragId.value = undefined;
  overIndex.value = undefined;
}

const ICONS = {
  add: "M12 5v14M5 12h14",
  duplicate: "M9 9h11v11H9zM5 15H4V4h11v1",
  up: "M12 19V5M5 12l7-7 7 7",
  down: "M12 5v14M19 12l-7 7-7-7",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6",
} as const;
</script>

<template>
  <nav class="section-list" :aria-label="t('app.sections')" data-testid="scene-list" @keydown.esc="confirmId = undefined">
    <section class="section-block">
      <h3>
        <button
          type="button"
          class="link"
          data-testid="presentation-link"
          :title="document.title"
          :aria-current="selectedSceneId === undefined ? 'true' : undefined"
          @click="emit('select', undefined)"
        >
          <svg class="tree-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4" /></svg>
          <span class="tree-title">{{ document.title }}</span>
          <span class="tree-count">{{ sceneIds.length }}</span>
        </button>
      </h3>

      <ol ref="listEl">
        <li
          v-for="(id, i) in sceneIds"
          :key="`${id}-${i}`"
          :class="{ dragging: dragId === id, over: overIndex === i && dragId !== id }"
          draggable="true"
          @dragstart="onDragStart($event, id)"
          @dragover.prevent="overIndex = i"
          @drop.prevent="onDrop(i)"
          @dragend="onDragEnd"
        >
          <button
            type="button"
            class="scene-btn"
            :data-scene-id="id"
            data-testid="scene-item"
            :aria-current="id === selectedSceneId ? 'true' : undefined"
            :title="t('app.sceneListHint')"
            aria-haspopup="menu"
            :aria-keyshortcuts="'Alt+ArrowUp Alt+ArrowDown Delete'"
            @click="emit('select', id)"
            @contextmenu="onContext($event, id)"
            @keydown="onItemKey($event, id)"
          >
            <span class="scene-no" aria-hidden="true">{{ i + 1 }}</span>
            <span class="scene-name">{{ titleOf(id) }}</span>
          </button>
        </li>
      </ol>
      <div class="scene-actions" role="toolbar" :aria-label="t('app.sceneActions')">
        <button type="button" class="btn small icon-btn" data-testid="add-scene" :title="t('app.addScene')" :aria-label="t('app.addScene')" @click="emit('add')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.add" /></svg>
        </button>
        <button
          type="button"
          class="btn small icon-btn"
          data-testid="scene-duplicate"
          :disabled="!hasSelection"
          :title="t('app.sceneDuplicate')"
          :aria-label="t('app.sceneDuplicate')"
          @click="selectedSceneId && emit('duplicate', selectedSceneId)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.duplicate" /></svg>
        </button>
        <button
          type="button"
          class="btn small icon-btn"
          data-testid="scene-up"
          :disabled="!hasSelection || selectedIndex === 0"
          :title="t('app.sceneMoveUp')"
          :aria-label="t('app.sceneMoveUp')"
          @click="selectedSceneId && move(selectedSceneId, -1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.up" /></svg>
        </button>
        <button
          type="button"
          class="btn small icon-btn"
          data-testid="scene-down"
          :disabled="!hasSelection || selectedIndex === sceneIds.length - 1"
          :title="t('app.sceneMoveDown')"
          :aria-label="t('app.sceneMoveDown')"
          @click="selectedSceneId && move(selectedSceneId, 1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.down" /></svg>
        </button>
        <button
          type="button"
          class="btn small icon-btn danger"
          data-testid="scene-delete"
          :disabled="!hasSelection"
          :title="t('app.sceneDelete')"
          :aria-label="t('app.sceneDelete')"
          @click="selectedSceneId && askDelete(selectedSceneId)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.trash" /></svg>
        </button>
      </div>
      <div v-if="confirmId" class="confirm confirm-below" role="alertdialog" aria-labelledby="scene-del-msg" data-testid="scene-delete-confirm">
        <p id="scene-del-msg">{{ t("app.sceneDeleteConfirm", { title: titleOf(confirmId) }) }}</p>
        <button type="button" class="btn small danger" data-testid="scene-delete-yes" @click="doDelete">{{ t("app.sceneDeleteYes") }}</button>
        <button type="button" class="btn small" data-testid="scene-delete-no" @click="confirmId = undefined">{{ t("app.sceneDeleteNo") }}</button>
      </div>

    </section>

    <Teleport to="body">
      <div v-if="menu" class="menu-backdrop" @click="closeMenu()" @contextmenu.prevent="closeMenu()"></div>
      <div
        v-if="menu"
        ref="menuEl"
        class="context-menu"
        role="menu"
        data-testid="scene-menu"
        :aria-label="t('app.sceneMenu', { title: titleOf(menu.id) })"
        :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
        @keydown="onMenuKey"
      >
        <button type="button" role="menuitem" data-testid="menu-duplicate" @click="menuAction('duplicate')">{{ t("app.sceneDuplicate") }}</button>
        <button type="button" role="menuitem" data-testid="menu-up" :disabled="menuIndex === 0" @click="menuAction('up')">{{ t("app.sceneMoveUp") }}</button>
        <button type="button" role="menuitem" data-testid="menu-down" :disabled="menuIndex === sceneIds.length - 1" @click="menuAction('down')">{{ t("app.sceneMoveDown") }}</button>
        <button type="button" role="menuitem" class="danger" data-testid="menu-delete" @click="menuAction('delete')">{{ t("app.sceneDelete") }}…</button>
      </div>
    </Teleport>
  </nav>
</template>
