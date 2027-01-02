<script setup lang="ts">
import type { Diagnostic, PresentationDocument } from "@pps/model";
import { NEUTRAL_PACK_ID } from "@pps/design";
import { describeDiagnostic, t } from "../i18n/de";

defineProps<{ document: PresentationDocument; diagnostics: Diagnostic[]; hidePack?: boolean }>();
</script>

<template>
  <section class="panel" :aria-label="hidePack ? t('app.diagnostics') : t('app.design')">
    <template v-if="hidePack" />
    <template v-else-if="document.designSnapshot.pack.id === NEUTRAL_PACK_ID">
      <h2>{{ t("app.design") }}</h2>
      <p data-testid="design-pack">{{ document.designSnapshot.pack.name }}</p>
      <p class="hint">{{ t("app.designNoneNote") }}</p>
    </template>
    <template v-else>
      <h2>{{ t("app.design") }}</h2>
      <p data-testid="design-pack">
        {{ t("app.designPack", { name: document.designSnapshot.pack.name, version: document.designSnapshot.pack.version }) }}
      </p>
      <p class="hint">{{ t("app.designNote") }}</p>
    </template>
    <component :is="hidePack ? 'h2' : 'h3'">{{ t("app.diagnostics") }}</component>
    <p v-if="diagnostics.length === 0" class="ok" data-testid="no-diagnostics">{{ t("app.noDiagnostics") }}</p>
    <ul v-else class="diagnostics" data-testid="diagnostics">
      <li v-for="(d, i) in diagnostics" :key="i" :data-severity="d.severity">
        <strong>{{ t(`app.severity.${d.severity}` as const) }}:</strong> {{ describeDiagnostic(d) }}
      </li>
    </ul>
  </section>
</template>
