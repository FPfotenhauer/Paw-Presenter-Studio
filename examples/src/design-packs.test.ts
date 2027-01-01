import { describe, expect, it } from "vitest";
import { applyCommand, createPresentation } from "@pps/editor-core";
import { blockingDiagnostics, checkDesign, resolveTextStyle } from "@pps/design";
import { validateDesignPack } from "@pps/model";
import { createExampleDesigns } from "./design-packs";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("Beispiel-Designpakete", () => {
  const designs = createExampleDesigns();

  it("es gibt vier Pakete mit eindeutigen IDs", () => {
    expect(designs).toHaveLength(4);
    expect(new Set(designs.map((d) => d.pack.id)).size).toBe(4);
  });

  for (const { pack, assets } of createExampleDesigns()) {
    describe(pack.name, () => {
      it("besteht die Paketvalidierung und hat vollständige Medien", () => {
        expect(validateDesignPack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
        expect([...assets().keys()].sort()).toEqual(pack.assets.map((a) => a.id).sort());
        for (const a of pack.assets) expect(a.rightsNote).toBeTruthy();
      });

      it("erzeugt Titel-, Inhalts- und Trennerszenen ohne blockierende Regelverletzung", () => {
        for (const start of ["title", "content"] as const) {
          const r = createPresentation({ id: "p-t", title: "Test", start, pack });
          if (!r.ok) throw new Error(JSON.stringify(r.diagnostics));
          expect(blockingDiagnostics(checkDesign(r.value))).toEqual([]);
          if (!pack.templates.some((t) => t.id === "divider")) continue;
          const added = applyCommand(r.value, { type: "AddScene", templateId: "divider", title: "Kapitel" });
          if (!added.ok) throw new Error(JSON.stringify(added.diagnostics));
          expect(blockingDiagnostics(checkDesign(added.document))).toEqual([]);
        }
      });

      it("Text/Hintergrund-Kontrast erfüllt WCAG AA (Fließtext ≥ 4,5, große Überschriften ≥ 3)", () => {
        const surface = String(pack.tokens["color.surface"]);
        expect(contrast(resolveTextStyle(pack, { textRole: "body" }).color, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(resolveTextStyle(pack, { textRole: "heading" }).color, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(resolveTextStyle(pack, { textRole: "title" }).color, surface)).toBeGreaterThanOrEqual(3);
        expect(contrast(String(pack.tokens["color.accent"]), surface)).toBeGreaterThanOrEqual(3);
      });
    });
  }
});
