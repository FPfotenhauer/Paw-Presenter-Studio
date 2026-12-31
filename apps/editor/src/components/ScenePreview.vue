<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createSceneFrame, fitScale, renderScene } from "@pps/renderer";
import { bytesToBase64 } from "@pps/export-html";
import type { AssetStore, PresentationDocument, Scene } from "@pps/model";
import { allAssetDescriptors } from "@pps/model";

const props = defineProps<{ document: PresentationDocument; assets: AssetStore; scene: Scene }>();

const host = ref<HTMLElement | null>(null);
let observer: ResizeObserver | undefined;
let frame: ReturnType<typeof createSceneFrame> | undefined;

function assetUrl(id: string): string | undefined {
  const bytes = props.assets.get(id);
  const desc = allAssetDescriptors(props.document).find((a) => a.id === id);
  return bytes && desc ? `data:${desc.mime};base64,${bytesToBase64(bytes)}` : undefined;
}

function draw(): void {
  const el = host.value;
  if (!el) return;
  el.replaceChildren();
  const rendered = renderScene(
    {
      doc: el.ownerDocument,
      design: props.document.designSnapshot.pack,
      size: props.document.size,
      resolveAssetUrl: assetUrl,
    },
    props.scene,
  );
  frame = createSceneFrame(el.ownerDocument, rendered, props.document.size);
  el.appendChild(frame.el);
  fit();
}

function fit(): void {
  const el = host.value;
  if (!el || !frame) return;
  const s = fitScale({ width: el.clientWidth - 2, height: el.clientHeight - 2 }, props.document.size, "contain");
  if (s > 0) frame.setScale(s);
}

onMounted(() => {
  draw();
  if (host.value && typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(fit);
    observer.observe(host.value);
  }
});
onBeforeUnmount(() => observer?.disconnect());
watch(() => [props.document, props.scene, props.assets], draw);
</script>

<template>
  <div ref="host" class="scene-preview" data-testid="scene-preview" />
</template>
