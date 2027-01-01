import type { AssetDescriptor, Id, NavigationMode, PresentationDocument, Scene } from "./types";

export function allAssetDescriptors(doc: PresentationDocument): AssetDescriptor[] {
  return [...doc.assets, ...doc.designSnapshot.pack.assets];
}

export function findScene(doc: PresentationDocument, id: Id): Scene | undefined {
  return doc.scenes.find((s) => s.id === id);
}

/** Navigationsmodi, in denen eine Szene verwendet wird (höchstens einer, ADR-012). */
export function sceneModes(doc: PresentationDocument, sceneId: Id): NavigationMode[] {
  const nav = doc.navigation;
  const used = nav.mode === "board" ? nav.placements.some((p) => p.sceneId === sceneId) : nav.instances.some((i) => i.sceneId === sceneId);
  return used ? [nav.mode] : [];
}

/** Asset-IDs, die vom Dokument tatsächlich verwendet werden (Szenenbilder und feste Markenbilder). */
export function collectUsedAssetIds(doc: PresentationDocument): Set<Id> {
  const used = new Set<Id>();
  for (const scene of doc.scenes) {
    for (const el of scene.elements) if (el.type === "image") used.add(el.assetId);
  }
  for (const t of doc.designSnapshot.pack.templates) {
    for (const f of t.fixedElements) if (f.type === "image") used.add(f.assetId);
  }
  return used;
}
