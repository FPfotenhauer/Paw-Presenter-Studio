<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import BoardProperties from "./components/BoardProperties.vue";
import DesignPanel from "./components/DesignPanel.vue";
import PreviewPane from "./components/PreviewPane.vue";
import ScenePreview from "./components/ScenePreview.vue";
import SceneProperties from "./components/SceneProperties.vue";
import PresentationProperties from "./components/PresentationProperties.vue";
import SceneList from "./components/SceneList.vue";
import TimelineEditor from "./components/TimelineEditor.vue";
import NewPresentationDialog from "./components/NewPresentationDialog.vue";
import ZoomControls from "./components/ZoomControls.vue";
import { nextZoom, type ZoomSetting } from "./zoom";
import ToolBar from "./components/ToolBar.vue";
import ToolsPanel from "./components/ToolsPanel.vue";
import BackdropPanel from "./components/BackdropPanel.vue";
import { describeDiagnostic, t } from "./i18n/de";
import { useProject } from "./stores/project";

const p = useProject();
const fileInput = ref<HTMLInputElement | null>(null);
const imageInput = ref<HTMLInputElement | null>(null);
const newOpen = ref(false);
const designInput = ref<HTMLInputElement | null>(null);
const sideTab = ref<"scenes" | "tools">("scenes");
const tabs = [
  { id: "scenes", label: "app.tab.scenes" },
  { id: "tools", label: "app.tab.tools" },
] as const;

/** Tab-Muster nach WAI-ARIA: Pfeiltasten wechseln zwischen den Reitern und aktivieren sie. */
function onTabKey(event: KeyboardEvent): void {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;
  event.preventDefault();
  sideTab.value = sideTab.value === "scenes" ? "tools" : "scenes";
  void nextTick(() => document.getElementById(`tab-${sideTab.value}`)?.focus());
}

const selectedElements = computed(() => {
  const ids = p.selectedElementIds.value;
  return p.selectedScene.value?.elements.filter((e) => ids.includes(e.id)) ?? [];
});
/** Gruppieren, wenn die Auswahl nicht schon genau eine Gruppe ist; Auflösen, wenn ein Mitglied gruppiert ist. */
const backdropOpen = ref(false);
/** Zoom der Szenenansicht (einpassen, Breite oder fester Maßstab) und tatsächlich angezeigter Maßstab. */
const zoom = ref<ZoomSetting>("fit");
const shownScale = ref(1);
function zoomStep(direction: 1 | -1): void {
  const next = nextZoom(shownScale.value, direction);
  if (next !== undefined) zoom.value = next;
}
watch(() => p.selectedElementIds.value.length, (n) => { if (n > 0) backdropOpen.value = false; });
// Wechsel zu Szenen oder zu einer anderen Szene zeigt wieder deren Eigenschaften statt des Hintergrundpanels.
watch([sideTab, () => p.selectedSceneId.value], () => { backdropOpen.value = false; });
const hasSelection = computed(() => Boolean(p.selectedScene.value) && p.selectedElementIds.value.length > 0);
const canGroup = computed(() => {
  const els = selectedElements.value;
  if (els.length < 2) return false;
  const first = els[0]?.groupId;
  return !(first !== undefined && els.every((e) => e.groupId === first));
});
const canUngroup = computed(() => selectedElements.value.some((e) => e.groupId !== undefined));

/** Strg+Z / Strg+Y / Strg+Umschalt+Z; in Eingabefeldern bleibt das native Rückgängig des Browsers erhalten. */
function onGlobalKey(e: KeyboardEvent): void {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || p.mode.value !== "edit" || newOpen.value) return;
  const target = e.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
  const key = e.key.toLowerCase();
  if (key === "z" && !e.shiftKey) p.undo();
  else if (key === "y" || (key === "z" && e.shiftKey)) p.redo();
  else return;
  e.preventDefault();
}
onMounted(() => {
  window.addEventListener("keydown", onGlobalKey);
  void p.startAutosave();
});
onBeforeUnmount(() => window.removeEventListener("keydown", onGlobalKey));

function onInsert(kind: "text" | "markdown" | "image"): void {
  if (kind === "image") imageInput.value?.click();
  else p.addElement(kind);
}

async function onImage(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await p.addImageFile(file);
  input.value = "";
}

async function onDesignFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await p.importDesignPack(file);
  input.value = "";
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await p.openArchive(file);
  input.value = "";
}
</script>

<template>
  <div class="app">
    <ToolBar
      :mode="p.mode.value"
      :project-title="p.document.value.title"
      :dirty="p.dirty.value"
      :autosave="p.autosave.value"
      :undo-title="p.canUndo.value ? t('app.undoWith', { label: p.undoName.value ?? '' }) : undefined"
      :redo-title="p.canRedo.value ? t('app.redoWith', { label: p.redoName.value ?? '' }) : undefined"
      @new="newOpen = true"
      @open="fileInput?.click()"
      @save="p.saveArchive()"
      @sample="p.loadSample()"
      @mode="p.setMode"
      @export="p.exportHtml(false)"
      @undo="p.undo()"
      @redo="p.redo()"
    />
    <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="sr-only" tabindex="-1" :aria-label="t('app.imageInput')" data-testid="image-input" @change="onImage" />
    <input ref="designInput" type="file" accept=".hdesign,application/zip" class="sr-only" tabindex="-1" :aria-label="t('app.designImportInput')" data-testid="design-import-input" @change="onDesignFile" />
    <input ref="fileInput" type="file" accept=".hpres,application/zip" class="sr-only" :aria-label="t('app.fileInput')" data-testid="open-input" @change="onFile" />
    <NewPresentationDialog
      :open="newOpen"
      :dirty="p.dirty.value"
      :designs="p.designLibrary.value"
      :last-imported="p.lastImportedDesign.value"
      @import-design="designInput?.click()"
      @close="newOpen = false"
      @create="(input) => { if (p.createNew(input)) newOpen = false; }"
    />

    <section v-if="p.exportOutcome.value" class="export-outcome" role="alert" data-testid="export-outcome">
      <template v-if="p.exportOutcome.value.blocking.length > 0">
        <strong>{{ t("app.exportBlocked") }}</strong>
        <ul>
          <li v-for="(d, i) in p.exportOutcome.value.blocking" :key="i">{{ describeDiagnostic(d) }}</li>
        </ul>
      </template>
      <template v-if="p.exportOutcome.value.awaitingConfirmation">
        <strong>{{ t("app.exportWarnings") }}</strong>
        <ul>
          <li v-for="(d, i) in p.exportOutcome.value.warnings" :key="i">{{ describeDiagnostic(d) }}</li>
        </ul>
        <button type="button" class="btn primary" data-testid="export-confirm" @click="p.exportHtml(true)">
          {{ t("app.exportConfirm") }}
        </button>
      </template>
    </section>

    <main v-if="p.mode.value === 'edit'" class="workspace">
      <aside class="left" :aria-label="t('app.sidebar')">
        <div class="tabs" role="tablist" :aria-label="t('app.sidebar')" @keydown="onTabKey">
          <button
            v-for="tab in tabs"
            :id="`tab-${tab.id}`"
            :key="tab.id"
            type="button"
            role="tab"
            class="tab"
            :aria-selected="sideTab === tab.id"
            :aria-controls="`panel-${tab.id}`"
            :tabindex="sideTab === tab.id ? 0 : -1"
            :data-testid="`tab-${tab.id}`"
            @click="sideTab = tab.id"
          >
            {{ t(tab.label) }}
          </button>
        </div>
        <div v-if="sideTab === 'tools'" id="panel-tools" role="tabpanel" aria-labelledby="tab-tools" data-testid="panel-tools">
          <ToolsPanel
            :backdrop-open="backdropOpen"
            :can-insert="Boolean(p.selectedScene.value)"
            :selection-count="p.selectedScene.value ? p.selectedElementIds.value.length : 0"
            :can-group="canGroup"
            :can-ungroup="canUngroup"
            @toggle-backdrop="backdropOpen = !backdropOpen"
            @insert="onInsert"
            @insert-shape="p.addShape"
            @order="p.reorderElements"
            @align="p.alignElements"
            @distribute="p.distributeElements"
            @group="p.groupElements"
            @ungroup="p.ungroupElements"
            @duplicate="p.duplicateElements"
            @delete="p.deleteElements"
          />
        </div>
        <div v-else id="panel-scenes" role="tabpanel" aria-labelledby="tab-scenes" data-testid="panel-scenes">
        <SceneList
          :document="p.document.value"
          :selected-scene-id="p.selectedSceneId.value"
          @select="p.select"
          @add="p.dispatch({ type: 'AddScene' })"
          @duplicate="p.duplicateScene"
          @remove="p.deleteScene"
          @move="p.moveScene"
        />
        </div>
      </aside>
      <section class="center" aria-label="Szenenansicht">
        <ScenePreview
          v-if="p.selectedScene.value"
          :document="p.document.value"
          :assets="p.assets.value"
          :scene="p.selectedScene.value"
          :selected-element-ids="p.selectedElementIds.value"
          :zoom="zoom"
          @scaled="(s) => (shownScale = s)"
          @zoom-step="zoomStep"
          @select="p.selectElements"
          @command="p.dispatch"
        />
        <p v-else class="hint">{{ t("app.presentationNoScene") }}</p>
      </section>
      <aside class="right">
        <BackdropPanel v-if="backdropOpen" :document="p.document.value" :scene="p.selectedScene.value" @command="p.dispatch" @close="backdropOpen = false" />
        <template v-else-if="p.selectedScene.value">
          <SceneProperties
            :key="`s${p.rejectedEdits.value}`"
            :scene="p.selectedScene.value"
            :pack="p.document.value.designSnapshot.pack"
            :document="p.document.value"
            :selected-element-ids="p.selectedElementIds.value"
            @command="p.dispatch"
          />
        </template>
        <template v-else>
          <PresentationProperties
            :key="`pres${p.rejectedEdits.value}`"
            :document="p.document.value"
            :designs="p.designLibrary.value"
            @command="p.dispatch"
            @change-design="p.changeDesign"
            @import-design="designInput?.click()"
            @export-design="p.exportLibraryDesign"
            @export-project-design="p.exportProjectDesign"
          />
          <TimelineEditor v-if="p.document.value.navigation.mode === 'scroll'" :key="`t${p.rejectedEdits.value}`" :navigation="p.document.value.navigation" @command="p.dispatch" />
          <BoardProperties v-if="p.document.value.navigation.mode === 'board'" :key="`b${p.rejectedEdits.value}`" :navigation="p.document.value.navigation" :document="p.document.value" @command="p.dispatch" />
        </template>
        <DesignPanel :hide-pack="hasSelection || backdropOpen" :document="p.document.value" :diagnostics="p.diagnostics.value" />
      </aside>
    </main>
    <PreviewPane v-else :document="p.document.value" :assets="p.assets.value" @back="p.setMode('edit')" />

    <footer class="footer">
      <div class="messages" :aria-label="t('app.messages')" aria-live="polite" data-testid="messages">
        <p v-for="m in p.messages.value" :key="m.id" :data-severity="m.severity">{{ m.text }}</p>
      </div>
      <ZoomControls v-if="p.mode.value === 'edit' && p.selectedScene.value" v-model:zoom="zoom" :shown="shownScale" />
    </footer>
  </div>
</template>
