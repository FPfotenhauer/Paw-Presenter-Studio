<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { buildPlayerData } from "@pps/export-html";
import { mountPlayer, type PlayerHandle } from "@pps/player";
import type { AssetStore, PresentationDocument } from "@pps/model";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; assets: AssetStore }>();
const emit = defineEmits<{ back: [] }>();
const host = ref<HTMLElement | null>(null);
let handle: PlayerHandle | undefined;

onMounted(() => {
  if (!host.value) return;
  // Unveränderlicher Snapshot über dieselbe Funktion wie der Export (X-01); der Player kann nichts zurückschreiben.
  handle = mountPlayer(host.value, buildPlayerData(props.document, props.assets));
});
onBeforeUnmount(() => handle?.dispose());
</script>

<template>
  <section class="preview" aria-label="Vorschau">
    <div class="preview-bar">
      <button type="button" class="btn" data-testid="back-to-edit" @click="emit('back')">{{ t("app.backToEdit") }}</button>
      <span class="hint">{{ t("app.previewNote") }}</span>
    </div>
    <div ref="host" class="preview-host" data-testid="preview-host" />
  </section>
</template>
