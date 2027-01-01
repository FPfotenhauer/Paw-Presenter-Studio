<script setup lang="ts">
import { computed, ref } from "vue";
import type { DesignPack, NavigationMode, PresentationDocument } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";

const props = defineProps<{ document: PresentationDocument; designs: { pack: DesignPack; none?: boolean; imported?: boolean }[] }>();
const emit = defineEmits<{ command: [command: Command]; changeDesign: [index: number]; importDesign: []; exportDesign: [index: number]; exportProjectDesign: [] }>();

const modes: NavigationMode[] = ["slides", "scroll", "board"];
const presets = [
  { id: "16:9", label: "16:9 (1920 × 1080)", width: 1920, height: 1080 },
  { id: "16:10", label: "16:10 (1920 × 1200)", width: 1920, height: 1200 },
  { id: "4:3", label: "4:3 (1600 × 1200)", width: 1600, height: 1200 },
  { id: "1:1", label: "1:1 (1080 × 1080)", width: 1080, height: 1080 },
];
const pack = computed(() => props.document.designSnapshot.pack);
const colorTokens = computed(() => Object.keys(pack.value.tokens).filter((k) => k.startsWith("color.")));
const size = computed(() => props.document.size);
const preset = computed(() => presets.find((p) => p.width === size.value.width && p.height === size.value.height)?.id ?? "custom");
/** -1: Das Paket des Projekts ist (noch) nicht in der Bibliothek, z. B. nach dem Öffnen einer Projektdatei. */
const currentDesign = computed(() => props.designs.findIndex((d) => d.pack.id === pack.value.id && d.pack.version === pack.value.version));
const pendingDesign = ref<number | undefined>(undefined);
const designLabel = (d: { pack: DesignPack; none?: boolean; imported?: boolean }): string =>
  `${d.pack.name}${d.none ? "" : ` ${d.pack.version}`}${d.imported ? ` (${t("app.designImportedTag")})` : ""}`;
const chosenDesign = computed(() => pendingDesign.value ?? currentDesign.value);

function val(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement).value;
}
function setSize(width: number, height: number): void {
  emit("command", { type: "SetPresentationSize", size: { width, height } });
}
function onPreset(event: Event): void {
  const p = presets.find((x) => x.id === val(event));
  if (p) setSize(p.width, p.height);
}
</script>

<template>
  <section class="panel" :aria-label="t('app.presentation')" data-testid="presentation-props">
    <h2>{{ t("app.presentation") }}</h2>
    <label class="field">
      <span>{{ t("app.presentationTitle") }}</span>
      <input type="text" :value="document.title" data-testid="presentation-title" @change="emit('command', { type: 'SetPresentationTitle', title: val($event) })" />
    </label>

    <label class="field">
      <span>{{ t("app.navigation") }}</span>
      <select :value="document.navigation.mode" data-testid="navigation-mode" @change="emit('command', { type: 'SetNavigationMode', mode: val($event) as NavigationMode })">
        <option v-for="m in modes" :key="m" :value="m">{{ t(`app.mode.${m}` as const) }}</option>
      </select>
    </label>
    <p class="hint">{{ t("app.navigationNote") }}</p>

    <label class="field">
      <span>{{ t("app.presentationBackground") }}</span>
      <select :value="document.background?.token ?? ''" data-testid="presentation-background" @change="emit('command', { type: 'SetPresentationBackground', ...(val($event) ? { token: val($event) } : {}) })">
        <option value="">{{ t("app.sceneBackgroundDefault") }}</option>
        <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
      </select>
    </label>

    <fieldset class="grid" :aria-label="t('app.presentationSize')">
      <legend>{{ t("app.presentationSize") }}</legend>
      <label class="field">
        <span>{{ t("app.presentationSizePreset") }}</span>
        <select :value="preset" data-testid="presentation-size-preset" @change="onPreset">
          <option v-for="p in presets" :key="p.id" :value="p.id">{{ p.label }}</option>
          <option v-if="preset === 'custom'" value="custom">{{ t("app.presentationSizeCustom") }}</option>
        </select>
      </label>
      <label class="field"><span>{{ t("app.presentationWidth") }}</span>
        <input type="number" step="10" min="100" max="10000" :value="size.width" data-testid="presentation-width" @change="setSize(Number(val($event)), size.height)" />
      </label>
      <label class="field"><span>{{ t("app.presentationHeight") }}</span>
        <input type="number" step="10" min="100" max="10000" :value="size.height" data-testid="presentation-height" @change="setSize(size.width, Number(val($event)))" />
      </label>
    </fieldset>
    <p class="hint">{{ t("app.presentationSizeNote") }}</p>

    <label class="field">
      <span>{{ t("app.presentationDesign") }}</span>
      <select :value="chosenDesign" data-testid="presentation-design" @change="pendingDesign = Number(val($event))">
        <option v-if="currentDesign < 0" :value="-1">{{ t("app.designCurrentNotInLibrary", { name: pack.name, version: pack.version }) }}</option>
        <option v-for="(d, i) in designs" :key="`${d.pack.id}@${d.pack.version}`" :value="i">{{ designLabel(d) }}</option>
      </select>
    </label>
    <p class="hint">{{ t("app.presentationDesignNote") }}</p>
    <div class="row">
      <button type="button" class="btn small" :disabled="chosenDesign === currentDesign || chosenDesign < 0" data-testid="presentation-design-change" @click="emit('changeDesign', chosenDesign); pendingDesign = undefined">
        {{ t("app.presentationDesignChange") }}
      </button>
      <button type="button" class="btn small" data-testid="design-import" @click="emit('importDesign')">{{ t("app.designImport") }}</button>
      <button type="button" class="btn small" :disabled="chosenDesign < 0" data-testid="design-export-selected" @click="emit('exportDesign', chosenDesign)">{{ t("app.designExportSelected") }}</button>
      <button type="button" class="btn small" data-testid="design-export-project" @click="emit('exportProjectDesign')">{{ t("app.designExportProject") }}</button>
    </div>
    <p class="hint">{{ t("app.designImportNote") }}</p>
  </section>
</template>
