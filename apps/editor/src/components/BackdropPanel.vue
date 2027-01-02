<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { BACKDROP_DIRECTIONS, BACKDROP_KINDS, BACKDROP_LIMITS, type Backdrop, type BackdropKind, type PresentationDocument, type Scene } from "@pps/model";
import { backdropCss, NEUTRAL_PACK_ID, resolveSceneBackground } from "@pps/design";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";
import ColorPalette from "./ColorPalette.vue";

/** Werkzeug „Hintergrund“: erzeugt dezente Hintergrundbilder für Szene, alle Szenen, Scroll-Seite oder Board. */
const props = defineProps<{ document: PresentationDocument; scene?: Scene | undefined }>();
const emit = defineEmits<{ command: [command: Command]; close: [] }>();

type Target = "scene" | "presentation" | "navigation";
const pack = computed(() => props.document.designSnapshot.pack);
const navMode = computed(() => props.document.navigation.mode);
const targets = computed<Target[]>(() => [...(props.scene ? (["scene"] as const) : []), "presentation", ...(navMode.value !== "slides" ? (["navigation"] as const) : [])]);
const target = ref<Target>(props.scene ? "scene" : "presentation");
watch(targets, (list) => { if (!list.includes(target.value)) target.value = list[0] ?? "presentation"; });

/** Gespeicherter Stand des gewählten Ziels. */
const saved = computed<Backdrop | undefined>(() => {
  if (target.value === "scene") return props.scene?.backdrop;
  if (target.value === "presentation") return props.document.backdrop;
  const nav = props.document.navigation;
  return nav.mode === "slides" ? undefined : nav.backdrop;
});

/** Entwurf: Änderungen gelten erst nach „Hintergrund anwenden“. */
const draft = ref<Backdrop | undefined>(saved.value ? { ...saved.value } : undefined);
const current = computed(() => draft.value);
watch([() => JSON.stringify(saved.value), target, () => props.scene?.id], () => { draft.value = saved.value ? { ...saved.value } : undefined; });
const dirty = computed(() => draft.value !== undefined && JSON.stringify(draft.value) !== JSON.stringify(saved.value));

/** Farbe passend zum Designpaket: Primärfarbe, sonst Textfarbe, sonst neutrales Grau. */
const defaultColor = computed(() => ["color.primary", "color.accent", "color.text"].find((k) => typeof pack.value.tokens[k] === "string") ?? "#808080");
const neutralPack = computed(() => pack.value.id === NEUTRAL_PACK_ID);
const previewBase = computed(() => (props.scene ? resolveSceneBackground(pack.value, props.scene, props.document.background?.token) : "#ffffff"));

function fresh(kind: BackdropKind): Backdrop {
  const vertical = target.value === "navigation" && navMode.value === "scroll";
  return {
    kind,
    color: current.value?.color ?? defaultColor.value,
    opacity: current.value?.opacity ?? (kind === "gradient" ? 0.16 : 0.12),
    size: current.value?.size ?? 80,
    ...(kind === "timeline" ? { direction: vertical ? ("vertical" as const) : ("horizontal" as const) } : {}),
  };
}

function thumb(kind: BackdropKind): Record<string, string> {
  const css = backdropCss(pack.value, { ...fresh(kind), opacity: 0.35, size: Math.max(BACKDROP_LIMITS.minSize, Math.round((current.value?.size ?? 80) / 3)) });
  return { backgroundColor: previewBase.value, backgroundImage: css.image, backgroundSize: css.size, backgroundRepeat: css.repeat, backgroundPosition: css.position };
}

function apply(backdrop: Backdrop | undefined): void {
  if (target.value === "scene" && props.scene) emit("command", { type: "SetSceneBackdrop", sceneId: props.scene.id, ...(backdrop ? { backdrop } : {}) });
  else if (target.value === "presentation") emit("command", { type: "SetPresentationBackdrop", ...(backdrop ? { backdrop } : {}) });
  else if (target.value === "navigation") emit("command", { type: "SetNavigationBackdrop", ...(backdrop ? { backdrop } : {}) });
}
function patch(p: Partial<Backdrop>): void {
  if (draft.value) draft.value = { ...draft.value, ...p };
}
function choose(kind: BackdropKind): void {
  draft.value = fresh(kind);
}
function remove(): void {
  draft.value = undefined;
  apply(undefined);
}
function applyDraft(): void {
  if (draft.value) apply({ ...draft.value });
}
const previewStyle = computed<Record<string, string>>(() => {
  const css = draft.value ? backdropCss(pack.value, draft.value) : undefined;
  return { backgroundColor: previewBase.value, aspectRatio: `${props.document.size.width} / ${props.document.size.height}`, ...(css ? { backgroundImage: css.image, backgroundSize: css.size, backgroundRepeat: css.repeat, backgroundPosition: css.position } : {}) };
});
const value = (e: Event): string => (e.target as HTMLInputElement | HTMLSelectElement).value;
const usesDirection = computed(() => current.value !== undefined && ["lines", "gradient", "timeline"].includes(current.value.kind));
const navHint = computed(() => target.value === "navigation");
</script>

<template>
  <section class="panel backdrop-panel" :aria-label="t('app.backdrop')" data-testid="backdrop-panel">
    <h2>{{ t("app.backdrop") }}</h2>
    <fieldset class="field backdrop-targets">
      <legend>{{ t("app.backdrop.target") }}</legend>
      <label v-for="tg in targets" :key="tg" class="check">
        <input v-model="target" type="radio" name="backdrop-target" :value="tg" :data-testid="`bd-target-${tg}`" />
        {{ tg === "navigation" ? t(`app.backdrop.target.${navMode === "scroll" ? "scroll" : "board"}` as const) : t(`app.backdrop.target.${tg}` as const) }}
      </label>
    </fieldset>

    <div class="backdrop-kinds" role="group" :aria-label="t('app.backdrop.pattern')">
      <button
        v-for="k in BACKDROP_KINDS"
        :key="k"
        type="button"
        class="backdrop-kind"
        :aria-pressed="current?.kind === k"
        :title="t(`app.backdrop.kind.${k}` as const)"
        :data-testid="`bd-kind-${k}`"
        @click="choose(k)"
      >
        <span class="backdrop-thumb" :style="thumb(k)" aria-hidden="true"></span>
        <span>{{ t(`app.backdrop.kind.${k}` as const) }}</span>
      </button>
    </div>

    <div class="backdrop-preview" :style="previewStyle" role="img" :aria-label="t('app.backdrop.preview')" data-testid="bd-preview"></div>

    <template v-if="current">
      <ColorPalette :label="t('app.backdrop.color')" :tokens="pack.tokens" :model-value="current.color" none-label="" hide-none standard :hide-design="neutralPack" testid="bd-color" @update:model-value="(c) => patch({ color: c })" />
      <label class="field">
        <span>{{ t("app.backdrop.opacity", { value: Math.round(current.opacity * 100) }) }}</span>
        <input type="range" :min="BACKDROP_LIMITS.minOpacity * 100" :max="BACKDROP_LIMITS.maxOpacity * 100" step="1" :value="Math.round(current.opacity * 100)" data-testid="bd-opacity" @input="patch({ opacity: Number(value($event)) / 100 })" />
      </label>
      <label v-if="current.kind !== 'gradient'" class="field">
        <span>{{ t("app.backdrop.size", { value: current.size }) }}</span>
        <input type="range" :min="BACKDROP_LIMITS.minSize" :max="BACKDROP_LIMITS.maxSize" step="4" :value="current.size" data-testid="bd-size" @input="patch({ size: Number(value($event)) })" />
      </label>
      <label v-if="usesDirection" class="field">
        <span>{{ t("app.backdrop.direction") }}</span>
        <select :value="current.direction ?? (current.kind === 'timeline' ? 'horizontal' : 'diagonal')" data-testid="bd-direction" @change="patch({ direction: value($event) as Backdrop['direction'] })">
          <option v-for="d in BACKDROP_DIRECTIONS" :key="d" :value="d">{{ t(`app.backdrop.direction.${d}` as const) }}</option>
        </select>
      </label>
    </template>
    <p v-else class="hint" data-testid="bd-none">{{ t("app.backdrop.none") }}</p>
    <p v-if="dirty" class="hint" data-testid="bd-dirty">{{ t("app.backdrop.unapplied") }}</p>
    <div class="backdrop-actions">
      <button type="button" class="btn primary" :disabled="!dirty" data-testid="bd-apply" @click="applyDraft">{{ t("app.backdrop.apply") }}</button>
      <button type="button" class="btn" :disabled="saved === undefined" data-testid="bd-remove" @click="remove">{{ t("app.backdrop.remove") }}</button>
      <button type="button" class="btn" data-testid="bd-close" @click="emit('close')">{{ t("app.backdrop.close") }}</button>
    </div>
    <p v-if="navHint" class="hint">{{ t("app.backdrop.previewHint") }}</p>
  </section>
</template>
