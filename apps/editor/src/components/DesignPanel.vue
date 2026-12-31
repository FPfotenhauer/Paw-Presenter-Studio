<script setup lang="ts">
import type { Diagnostic, PresentationDocument } from "@pps/model";
import { describeDiagnostic, t } from "../i18n/de";

defineProps<{ document: PresentationDocument; diagnostics: Diagnostic[] }>();
</script>

<template>
  <section class="panel" :aria-label="t('app.design')">
    <h2>{{ t("app.design") }}</h2>
    <p data-testid="design-pack">
      {{ t("app.designPack", { name: document.designSnapshot.pack.name, version: document.designSnapshot.pack.version }) }}
    </p>
    <p class="hint">{{ t("app.designNote") }}</p>
    <h3>{{ t("app.diagnostics") }}</h3>
    <p v-if="diagnostics.length === 0" class="ok" data-testid="no-diagnostics">{{ t("app.noDiagnostics") }}</p>
    <ul v-else class="diagnostics" data-testid="diagnostics">
      <li v-for="(d, i) in diagnostics" :key="i" :data-severity="d.severity">
        <strong>{{ t(`app.severity.${d.severity}` as const) }}:</strong> {{ describeDiagnostic(d) }}
      </li>
    </ul>
  </section>
</template>
