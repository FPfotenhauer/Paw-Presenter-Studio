import { describe, expect, it } from "vitest";
import { checkDesign, blockingDiagnostics, NEUTRAL_PACK_ID } from "@pps/design";
import type { AssetDescriptor } from "@pps/model";
import { applyCommand, type Command } from "./commands";
import { createPresentation } from "./create";

function neutral() {
  const r = createPresentation({ id: "p-neutral", title: "Ohne Design", start: "content" });
  if (!r.ok) throw new Error(JSON.stringify(r.diagnostics));
  return r.value;
}
function run(doc: ReturnType<typeof neutral>, c: Command) {
  const r = applyCommand(doc, c);
  if (!r.ok) throw new Error(JSON.stringify(r.diagnostics));
  return r;
}
const asset: AssetDescriptor = { id: "img-1", name: "foto.png", mime: "image/png", size: 10, sha256: "a".repeat(64) };

describe("Projekt ohne Designpaket", () => {
  it("nutzt das eingebaute neutrale Paket als Snapshot; Titel- und Inhaltsfolie funktionieren", () => {
    const doc = neutral();
    expect(doc.designSnapshot.pack.id).toBe(NEUTRAL_PACK_ID);
    expect(doc.scenes[0]!.elements.map((e) => e.type)).toEqual(["text", "markdown"]);
    expect(blockingDiagnostics(checkDesign(doc))).toEqual([]);
    expect(checkDesign(doc)).toEqual([]);
    const title = createPresentation({ id: "p-t", title: "Titel", start: "title" });
    expect(title.ok && title.value.scenes[0]!.elements[0]).toMatchObject({ content: "Titel" });
    expect(applyCommand(doc, { type: "AddScene", sectionId: "section-1" }).ok).toBe(true);
  });
});

describe("Leere Startpräsentation", () => {
  it("erzeugt eine gültige Folie ohne Elemente und ohne Vorlagenbezug", () => {
    const r = createPresentation({ id: "p-leer", title: "Leer", start: "blank" });
    if (!r.ok) throw new Error(JSON.stringify(r.diagnostics));
    expect(r.value.scenes[0]).toMatchObject({ elements: [], readingOrder: [] });
    expect(r.value.scenes[0]!.layoutRef).toBeUndefined();
    expect(checkDesign(r.value)).toEqual([]);
    expect(applyCommand(r.value, { type: "AddElement", sceneId: r.value.scenes[0]!.id, element: { kind: "text" } }).ok).toBe(true);
  });
});

describe("Elemente platzieren", () => {
  it("AddElement fügt Text und Markdown mit Lesereihenfolge und höchstem zIndex hinzu", () => {
    let doc = neutral();
    const r = run(doc, { type: "AddElement", sceneId: doc.scenes[0]!.id, element: { kind: "text" } });
    doc = r.document;
    const scene = doc.scenes[0]!;
    const el = scene.elements.at(-1)!;
    expect(el.id).toBe(r.createdElementId);
    expect(el).toMatchObject({ type: "text", style: { textRole: "body" } });
    expect(scene.readingOrder.at(-1)).toBe(el.id);
    expect(el.zIndex).toBeGreaterThan(Math.max(...scene.elements.slice(0, -1).map((e) => e.zIndex)));
    doc = run(doc, { type: "AddElement", sceneId: scene.id, element: { kind: "markdown" } }).document;
    expect(doc.scenes[0]!.elements).toHaveLength(4);
  });

  it("Bild: Asset registrieren, platzieren, Alt-Text pflegen; unbekannte oder doppelte Assets werden abgelehnt", () => {
    let doc = neutral();
    const sceneId = doc.scenes[0]!.id;
    expect(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "image", assetId: "img-1", alt: "x" } }).ok).toBe(false);
    doc = run(doc, { type: "AddAsset", asset }).document;
    expect(applyCommand(doc, { type: "AddAsset", asset }).ok).toBe(false);
    const placed = run(doc, { type: "AddElement", sceneId, element: { kind: "image", assetId: "img-1", alt: "Ein Foto" }, rect: { x: 10, y: 20, width: 300, height: 200 } });
    const id = placed.createdElementId!;
    expect(placed.document.scenes[0]!.elements.find((e) => e.id === id)).toMatchObject({ type: "image", rect: { x: 10, y: 20, width: 300, height: 200 }, fit: "contain" });
    const decorative = run(placed.document, { type: "SetImageProps", sceneId, elementId: id, patch: { alt: "", decorative: true, fit: "cover" } });
    expect(decorative.document.scenes[0]!.elements.find((e) => e.id === id)).toMatchObject({ decorative: true, fit: "cover" });
    // leerer Alt-Text ohne decorative ist ungültig
    expect(applyCommand(placed.document, { type: "SetImageProps", sceneId, elementId: id, patch: { alt: "" } }).ok).toBe(false);
  });

  it("SetElementRect verschiebt/skaliert, lehnt ungültige Werte ab; RemoveElement räumt die Lesereihenfolge auf", () => {
    const doc = neutral();
    const scene = doc.scenes[0]!;
    const id = scene.elements[0]!.id;
    const moved = run(doc, { type: "SetElementRect", sceneId: scene.id, elementId: id, rect: { x: 5, y: 6, width: 700, height: 80 } });
    expect(moved.document.scenes[0]!.elements[0]!.rect).toEqual({ x: 5, y: 6, width: 700, height: 80 });
    expect(applyCommand(doc, { type: "SetElementRect", sceneId: scene.id, elementId: id, rect: { x: 0, y: 0, width: -1, height: 80 } }).ok).toBe(false);
    expect(applyCommand(doc, { type: "SetElementRect", sceneId: scene.id, elementId: id, rect: { x: 1e12, y: 0, width: 5, height: 5 } }).ok).toBe(false);
    const removed = run(doc, { type: "RemoveElement", sceneId: scene.id, elementId: id });
    expect(removed.document.scenes[0]!.elements).toHaveLength(1);
    expect(removed.document.scenes[0]!.readingOrder).not.toContain(id);
  });

  it("SetElementTextRole akzeptiert nur Rollen des Pakets und keine Bildelemente", () => {
    const doc = neutral();
    const scene = doc.scenes[0]!;
    const id = scene.elements[0]!.id;
    expect(run(doc, { type: "SetElementTextRole", sceneId: scene.id, elementId: id, textRole: "caption" }).document.scenes[0]!.elements[0]).toMatchObject({ style: { textRole: "caption" } });
    expect(applyCommand(doc, { type: "SetElementTextRole", sceneId: scene.id, elementId: id, textRole: "gibt-es-nicht" }).ok).toBe(false);
    const withImg = run(run(doc, { type: "AddAsset", asset }).document, { type: "AddElement", sceneId: scene.id, element: { kind: "image", assetId: "img-1", alt: "a" } });
    expect(applyCommand(withImg.document, { type: "SetElementTextRole", sceneId: scene.id, elementId: withImg.createdElementId!, textRole: "body" }).ok).toBe(false);
  });
});
