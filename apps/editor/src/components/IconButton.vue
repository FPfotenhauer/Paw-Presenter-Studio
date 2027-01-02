<script setup lang="ts">
/** Symbolschaltfläche der Kopfzeile: Beschriftung als Tooltip und zugängliche Bezeichnung, Symbol als Pfadangaben (24×24, Kontur). */
defineProps<{ label: string; paths: readonly string[]; pressed?: boolean | undefined; primary?: boolean; disabled?: boolean }>();
</script>

<template>
  <button type="button" class="btn icon-btn" :class="{ primary }" :disabled="disabled" :aria-label="label" :title="label" :aria-pressed="pressed">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path v-for="d in paths" :key="d" :d="d" />
    </svg>
  </button>
</template>
