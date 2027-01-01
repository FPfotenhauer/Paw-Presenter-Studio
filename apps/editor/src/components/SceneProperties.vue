<script setup lang="ts">
import { computed } from "vue";
import type { DesignPack, PresentationDocument, Rect, Scene, ShapeKind } from "@pps/model";
import { SHAPE_KINDS } from "@pps/model";
import type { Command } from "@pps/editor-core";
import { t } from "../i18n/de";
import ScenePlacement from "./ScenePlacement.vue";
import SelectionFormat from "./SelectionFormat.vue";

const props = defineProps<{ scene: Scene; pack: DesignPack; document: PresentationDocument; selectedElementIds?: string[] }>();
const emit = defineEmits<{ command: [command: Command]; select: [id: string | undefined] }>();

const colorTokens = computed(() => Object.keys(props.pack.tokens).filter((k) => k.startsWith("color.")));
const layoutName = computed(() => props.pack.templates.find((tpl) => tpl.id === props.scene.layoutRef)?.name);

const selectedIds = computed(() => props.selectedElementIds ?? []);
const selected = computed(() => (selectedIds.value.length === 1 ? props.scene.elements.find((e) => e.id === selectedIds.value[0]) : undefined));

function text(event: Event): string {
  return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
}

function setRect(key: keyof Rect, event: Event): void {
  const el = selected.value;
  if (!el) return;
  const value = Number((event.target as HTMLInputElement).value);
  emit("command", { type: "SetElementRect", sceneId: props.scene.id, elementId: el.id, rect: { ...el.rect, [key]: value } });
}
</script>

<template>
  <section class="panel" :aria-label="t('app.scene')">
    <h2>{{ t("app.scene") }}</h2>
    <label class="field">
      <span>{{ t("app.sceneTitle") }}</span>
      <input
        type="text"
        :value="scene.title"
        data-testid="scene-title"
        @change="emit('command', { type: 'SetSceneTitle', sceneId: scene.id, title: text($event) })"
      />
    </label>
    <label class="field">
      <span>{{ t("app.sceneBackground") }}</span>
      <select :value="scene.background?.token ?? ''" data-testid="scene-background" @change="emit('command', { type: 'SetSceneBackground', sceneId: scene.id, ...(text($event) ? { token: text($event) } : {}) })">
        <option value="">{{ t("app.sceneBackgroundDefault") }}</option>
        <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
      </select>
    </label>
    <p class="hint" data-testid="scene-layout">{{ layoutName ? t("app.sceneLayout", { name: layoutName }) : t("app.sceneLayoutNone") }}</p>
    <ScenePlacement :document="document" :scene="scene" @command="emit('command', $event)" />
    <section class="selected-element" :aria-label="t('app.selected')" data-testid="selected-element">
      <h3>{{ t("app.selected") }}</h3>
      <p v-if="selectedIds.length === 0" class="hint" data-testid="selected-none">{{ t("app.selectedNone") }}</p>
      <template v-else-if="selectedIds.length > 1">
        <p data-testid="selected-many">{{ t("app.selectedMany", { count: selectedIds.length }) }}</p>
        <p class="hint">{{ t("app.selectedManyHint") }}</p>
        <SelectionFormat :scene="scene" :pack="pack" :element-ids="selectedIds" @command="emit('command', $event)" />
        <button type="button" class="btn small" data-testid="sel-delete-all" @click="emit('command', { type: 'RemoveElements', sceneId: scene.id, elementIds: [...selectedIds] })">{{ t("app.elementDeleteMany", { count: selectedIds.length }) }}</button>
      </template>
      <template v-else-if="selected">
        <div class="grid4">
          <label class="field"><span>{{ t("app.elementX") }}</span><input type="number" step="10" :value="selected.rect.x" data-testid="sel-x" @change="setRect('x', $event)" /></label>
          <label class="field"><span>{{ t("app.elementY") }}</span><input type="number" step="10" :value="selected.rect.y" data-testid="sel-y" @change="setRect('y', $event)" /></label>
          <label class="field"><span>{{ t("app.elementWidth") }}</span><input type="number" step="10" min="20" :value="selected.rect.width" data-testid="sel-w" @change="setRect('width', $event)" /></label>
          <label class="field"><span>{{ t("app.elementHeight") }}</span><input type="number" step="10" min="20" :value="selected.rect.height" data-testid="sel-h" @change="setRect('height', $event)" /></label>
        </div>
        <template v-if="selected.type === 'shape'">
          <label class="field">
            <span>{{ t("app.shapeKind") }}</span>
            <select :value="selected.shape" data-testid="sel-shape" @change="emit('command', { type: 'SetShapeProps', sceneId: scene.id, elementId: selected.id, patch: { shape: text($event) as ShapeKind } })">
              <option v-for="k in SHAPE_KINDS" :key="k" :value="k">{{ t(`app.shape.${k}` as const) }}</option>
            </select>
          </label>
          <label v-if="selected.shape !== 'line' && selected.shape !== 'arrow'" class="field">
            <span>{{ t("app.shapeFill") }}</span>
            <select :value="selected.fillToken ?? ''" data-testid="sel-fill" @change="emit('command', { type: 'SetShapeProps', sceneId: scene.id, elementId: selected.id, patch: { fillToken: text($event) || null } })">
              <option value="">{{ t("app.shapeNone") }}</option>
              <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
            </select>
          </label>
          <label class="field">
            <span>{{ t("app.shapeStroke") }}</span>
            <select :value="selected.strokeToken ?? ''" data-testid="sel-stroke" @change="emit('command', { type: 'SetShapeProps', sceneId: scene.id, elementId: selected.id, patch: { strokeToken: text($event) || null } })">
              <option value="">{{ t("app.shapeNone") }}</option>
              <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
            </select>
          </label>
          <label class="field">
            <span>{{ t("app.shapeStrokeWidth") }}</span>
            <input type="number" min="0" max="64" step="1" :value="selected.strokeWidth" data-testid="sel-stroke-width" @change="emit('command', { type: 'SetShapeProps', sceneId: scene.id, elementId: selected.id, patch: { strokeWidth: Number(text($event)) } })" />
          </label>
          <label class="field">
            <span>{{ t("app.shapeAlt") }}</span>
            <input type="text" :value="selected.alt ?? ''" data-testid="sel-shape-alt" @change="emit('command', { type: 'SetShapeProps', sceneId: scene.id, elementId: selected.id, patch: { alt: text($event) || null } })" />
          </label>
        </template>
        <template v-else-if="selected.type !== 'image'">
        <label class="field">
          <span>{{ t("app.elementRole") }}</span>
          <select :value="selected.style.textRole" data-testid="sel-role" @change="emit('command', { type: 'SetElementTextRole', sceneId: scene.id, elementId: selected.id, textRole: text($event) })">
            <option v-for="(_, role) in pack.textRoles" :key="role" :value="role">{{ role }}</option>
          </select>
        </label>
        <label class="field">
          <span>{{ t("app.textColor") }}</span>
          <select :value="selected.style.colorToken ?? ''" data-testid="sel-text-color" @change="emit('command', { type: 'SetElementsStyle', sceneId: scene.id, elementIds: [selected.id], patch: { colorToken: text($event) || null } })">
            <option value="">{{ t("app.textColorRole") }}</option>
            <option v-for="tok in colorTokens" :key="tok" :value="tok">{{ tok }}</option>
          </select>
        </label>
        </template>
        <template v-else>
          <label class="field">
            <span>{{ t("app.elementAlt") }}</span>
            <input type="text" :value="selected.alt" :disabled="selected.decorative" data-testid="sel-alt" @change="emit('command', { type: 'SetImageProps', sceneId: scene.id, elementId: selected.id, patch: { alt: text($event) } })" />
          </label>
          <label class="check">
            <input type="checkbox" :checked="selected.decorative === true" data-testid="sel-decorative" @change="emit('command', { type: 'SetImageProps', sceneId: scene.id, elementId: selected.id, patch: { decorative: ($event.target as HTMLInputElement).checked, alt: ($event.target as HTMLInputElement).checked ? '' : selected.alt || 'Bild' } })" />
            {{ t("app.elementDecorative") }}
          </label>
          <label class="field">
            <span>{{ t("app.elementFit") }}</span>
            <select :value="selected.fit" data-testid="sel-fit" @change="emit('command', { type: 'SetImageProps', sceneId: scene.id, elementId: selected.id, patch: { fit: text($event) as 'contain' | 'cover' } })">
              <option value="contain">{{ t("app.elementFitContain") }}</option>
              <option value="cover">{{ t("app.elementFitCover") }}</option>
            </select>
          </label>
        </template>
        <button type="button" class="btn small" data-testid="sel-delete" @click="emit('command', { type: 'RemoveElement', sceneId: scene.id, elementId: selected.id })">{{ t("app.elementDelete") }}</button>
      </template>
    </section>
    <div v-for="el in scene.elements" :key="el.id" class="element" :class="{ selected: selectedIds.includes(el.id) }" @focusin="emit('select', el.id)">
      <template v-if="el.type === 'text'">
        <label class="field">
          <span>{{ t("app.elementText") }} ({{ el.style.textRole }})</span>
          <textarea
            rows="2"
            :value="el.content"
            :data-testid="`el-${el.id}`"
            @change="emit('command', { type: 'SetElementText', sceneId: scene.id, elementId: el.id, text: text($event) })"
          />
        </label>
      </template>
      <template v-else-if="el.type === 'markdown'">
        <label class="field">
          <span>{{ t("app.elementMarkdown") }}</span>
          <textarea
            rows="6"
            :value="el.source"
            :data-testid="`el-${el.id}`"
            @change="emit('command', { type: 'SetElementText', sceneId: scene.id, elementId: el.id, text: text($event) })"
          />
          <small class="hint">{{ t("app.markdownHelp") }}</small>
        </label>
      </template>
      <p v-else-if="el.type === 'shape'" class="hint">{{ t("app.elementShape", { kind: t(`app.shape.${el.shape}` as const) }) }}</p>
      <p v-else class="hint">{{ t("app.elementImage", { alt: el.alt }) }}</p>
    </div>
  </section>
</template>
