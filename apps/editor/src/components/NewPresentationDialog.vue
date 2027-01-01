<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import type { StartLayout } from "@pps/editor-core";
import type { DesignChoice } from "../stores/project";
import { t } from "../i18n/de";

const props = defineProps<{ open: boolean; dirty: boolean; designs: DesignChoice[]; lastImported?: number | undefined }>();
const emit = defineEmits<{
  close: [];
  create: [input: { title: string; description: string; start: StartLayout; designIndex: number }];
  importDesign: [];
}>();

const dialog = ref<HTMLDialogElement | null>(null);
const titleInput = ref<HTMLInputElement | null>(null);
const title = ref("");
const description = ref("");
const start = ref<StartLayout>("title");
const designIndex = ref(0);
const showError = ref(false);

watch(
  () => props.open,
  async (open) => {
    const el = dialog.value;
    if (!el) return;
    if (open && !el.open) {
      title.value = "";
      description.value = "";
      start.value = "title";
      designIndex.value = 0;
      showError.value = false;
      el.showModal();
      await nextTick();
      titleInput.value?.focus();
    } else if (!open && el.open) el.close();
  },
);

// Ein soeben importiertes Paket wird vorausgewählt.
watch(
  () => props.lastImported,
  (index) => {
    if (index !== undefined && props.open) designIndex.value = index;
  },
);

function submit(): void {
  if (title.value.trim() === "") {
    showError.value = true;
    titleInput.value?.focus();
    return;
  }
  emit("create", { title: title.value, description: description.value, start: start.value, designIndex: designIndex.value });
}
</script>

<template>
  <!-- Natives Dialogelement: Fokusfalle, Esc zum Schließen und Modalität kommen vom Browser. -->
  <dialog ref="dialog" class="dialog" aria-labelledby="new-title" data-testid="new-dialog" @close="emit('close')" @cancel.prevent="emit('close')">
    <form novalidate @submit.prevent="submit">
      <h2 id="new-title">{{ t("app.new.title") }}</h2>
      <p v-if="dirty" class="warn-box" role="alert" data-testid="new-dirty">{{ t("app.new.dirtyWarning") }}</p>
      <label class="field">
        <span>{{ t("app.new.name") }}</span>
        <input ref="titleInput" v-model="title" type="text" maxlength="200" required data-testid="new-name" :aria-invalid="showError" aria-describedby="new-name-error" />
        <small v-if="showError" id="new-name-error" class="error" data-testid="new-name-error">{{ t("app.new.titleRequired") }}</small>
      </label>
      <label class="field">
        <span>{{ t("app.new.description") }}</span>
        <textarea v-model="description" rows="2" maxlength="2000" data-testid="new-description" />
      </label>
      <label class="field">
        <span>{{ t("app.new.format") }}</span>
        <select disabled data-testid="new-format"><option>{{ t("app.new.formatValue") }}</option></select>
      </label>
      <label class="field">
        <span>{{ t("app.new.design") }}</span>
        <select v-model.number="designIndex" data-testid="new-design">
          <option v-for="(d, i) in designs" :key="`${d.pack.id}@${d.pack.version}`" :value="i">
            {{ d.none ? t("app.new.designNone") : t("app.new.designValue", { name: d.pack.name, version: d.pack.version }) }}
          </option>
        </select>
      </label>
      <button type="button" class="btn small" data-testid="new-import-design" @click="emit('importDesign')">{{ t("app.designImport") }}</button>
      <fieldset class="field radio">
        <legend>{{ t("app.new.start") }}</legend>
        <label><input v-model="start" type="radio" value="title" name="start" data-testid="new-start-title" /> {{ t("app.new.start.title") }}</label>
        <label><input v-model="start" type="radio" value="content" name="start" data-testid="new-start-content" /> {{ t("app.new.start.content") }}</label>
        <label><input v-model="start" type="radio" value="blank" name="start" data-testid="new-start-blank" /> {{ t("app.new.start.blank") }}</label>
      </fieldset>
      <div class="row end">
        <button type="button" class="btn" data-testid="new-cancel" @click="emit('close')">{{ t("app.new.cancel") }}</button>
        <button type="submit" class="btn primary" data-testid="new-create">{{ t("app.new.create") }}</button>
      </div>
    </form>
  </dialog>
</template>
