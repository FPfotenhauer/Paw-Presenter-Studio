<script setup lang="ts">
import { ref } from "vue";
import BoardProperties from "./components/BoardProperties.vue";
import DesignPanel from "./components/DesignPanel.vue";
import PreviewPane from "./components/PreviewPane.vue";
import ScenePreview from "./components/ScenePreview.vue";
import SceneProperties from "./components/SceneProperties.vue";
import SectionList from "./components/SectionList.vue";
import TimelineEditor from "./components/TimelineEditor.vue";
import NewPresentationDialog from "./components/NewPresentationDialog.vue";
import ToolBar from "./components/ToolBar.vue";
import { describeDiagnostic, t } from "./i18n/de";
import { useProject } from "./stores/project";

const p = useProject();
const fileInput = ref<HTMLInputElement | null>(null);
const newOpen = ref(false);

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
      :can-add-scene="Boolean(p.selectedSection.value)"
      :project-title="p.document.value.title"
      :dirty="p.dirty.value"
      @new="newOpen = true"
      @open="fileInput?.click()"
      @save="p.saveArchive()"
      @sample="p.loadSample()"
      @mode="p.setMode"
      @add-scene="p.selectedSection.value && p.dispatch({ type: 'AddScene', sectionId: p.selectedSection.value.id })"
      @export="p.exportHtml(false)"
    />
    <input ref="fileInput" type="file" accept=".hpres,application/zip" class="sr-only" :aria-label="t('app.fileInput')" data-testid="open-input" @change="onFile" />
    <NewPresentationDialog
      :open="newOpen"
      :dirty="p.dirty.value"
      :designs="p.designChoices"
      @close="newOpen = false"
      @create="(input) => { if (p.createNew(input)) newOpen = false; }"
    />

    <p class="notice">{{ t("app.draftNotice") }}</p>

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
      <aside class="left">
        <SectionList
          :document="p.document.value"
          :selected-section-id="p.selection.value.sectionId"
          :selected-scene-id="p.selection.value.sceneId"
          @select="p.select"
          @add="(id) => p.dispatch({ type: 'AddScene', sectionId: id })"
        />
      </aside>
      <section class="center" aria-label="Szenenansicht">
        <ScenePreview v-if="p.selectedScene.value" :document="p.document.value" :assets="p.assets.value" :scene="p.selectedScene.value" />
        <p v-else class="hint">{{ t("app.noSelection") }}</p>
      </section>
      <aside class="right">
        <SceneProperties v-if="p.selectedScene.value" :key="`s${p.rejectedEdits.value}`" :scene="p.selectedScene.value" @command="p.dispatch" />
        <TimelineEditor v-if="p.selectedSection.value?.mode === 'scroll'" :key="`t${p.rejectedEdits.value}`" :section="p.selectedSection.value" @command="p.dispatch" />
        <BoardProperties v-if="p.selectedSection.value?.mode === 'board'" :key="`b${p.rejectedEdits.value}`" :section="p.selectedSection.value" :document="p.document.value" @command="p.dispatch" />
        <DesignPanel :document="p.document.value" :diagnostics="p.diagnostics.value" />
      </aside>
    </main>
    <PreviewPane v-else :document="p.document.value" :assets="p.assets.value" @back="p.setMode('edit')" />

    <footer class="messages" :aria-label="t('app.messages')" aria-live="polite" data-testid="messages">
      <p v-for="m in p.messages.value" :key="m.id" :data-severity="m.severity">{{ m.text }}</p>
    </footer>
  </div>
</template>
