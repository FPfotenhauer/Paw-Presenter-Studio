import type { AssetDescriptor, Id, PresentationDocument, Scene, SectionMode } from "./types";

export function allAssetDescriptors(doc: PresentationDocument): AssetDescriptor[] {
  return [...doc.assets, ...doc.designSnapshot.pack.assets];
}

export function findScene(doc: PresentationDocument, id: Id): Scene | undefined {
  return doc.scenes.find((s) => s.id === id);
}

/** Alle Navigationsmodi, in denen eine Szene verwendet wird. */
export function sceneModes(doc: PresentationDocument, sceneId: Id): SectionMode[] {
  const modes = new Set<SectionMode>();
  for (const s of doc.sections) {
    const used =
      s.mode === "board"
        ? s.placements.some((p) => p.sceneId === sceneId)
        : s.instances.some((i) => i.sceneId === sceneId);
    if (used) modes.add(s.mode);
  }
  return [...modes];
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
