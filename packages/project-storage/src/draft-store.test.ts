import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import { createMemoryDraftStore, restoreDraft, saveDraft } from "./draft-store";

describe("Entwurfsspeicher (Autosave)", () => {
  it("speichert und stellt einen Entwurf vollständig wieder her", async () => {
    const store = createMemoryDraftStore();
    expect(await restoreDraft(store)).toBeUndefined();
    const { document, assets } = createSampleProject();
    const saved = await saveDraft(store, document, assets, () => 1234);
    expect(saved).toMatchObject({ ok: true, value: { savedAt: 1234 } });
    const restored = await restoreDraft(store);
    expect(restored?.ok).toBe(true);
    if (restored?.ok) {
      expect(restored.project.document).toEqual(document);
      expect([...restored.project.assets.keys()].sort()).toEqual([...assets.keys()].sort());
      expect(restored.savedAt).toBe(1234);
      expect(restored.title).toBe(document.title);
    }
  });

  it("ein fehlgeschlagenes Speichern lässt den letzten erfolgreichen Entwurf unverändert und meldet den Grund", async () => {
    const store = createMemoryDraftStore();
    const { document, assets } = createSampleProject();
    await saveDraft(store, document, assets, () => 1);
    const before = store.current;
    for (const reason of ["quota", "failed", "unavailable"] as const) {
      store.failNextSave = reason;
      const changed = { ...document, title: "Neuer Titel" };
      const result = await saveDraft(store, changed, assets, () => 2);
      expect(result).toMatchObject({ ok: false, reason });
      expect(store.current).toBe(before);
    }
  });

  it("legt einen beschädigten oder zu neuen Entwurf beiseite und meldet ihn, statt ihn zu überschreiben", async () => {
    const store = createMemoryDraftStore();
    store.current = { savedAt: 1, title: "kaputt", bytes: new TextEncoder().encode("kein Archiv") };
    const restored = await restoreDraft(store);
    expect(restored?.ok).toBe(false);
    expect(store.current).toBeUndefined();
    expect(store.quarantined?.title).toBe("kaputt");
  });

  it("verweigert das Speichern eines Dokuments mit fehlenden Medien, ohne den Entwurf zu berühren", async () => {
    const store = createMemoryDraftStore();
    const { document, assets } = createSampleProject();
    await saveDraft(store, document, assets, () => 1);
    const before = store.current;
    const result = await saveDraft(store, document, new Map(), () => 2); // Medien fehlen
    expect(result.ok).toBe(false);
    expect(store.current).toBe(before);
  });
});
