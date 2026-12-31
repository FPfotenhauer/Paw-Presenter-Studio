import { describe, expect, it } from "vitest";
import { createExampleDesignPack } from "@pps/examples";
import { checkDesign, blockingDiagnostics } from "@pps/design";
import { applyCommand } from "./commands";
import { createPresentation } from "./create";

const pack = createExampleDesignPack();

describe("createPresentation (P-01)", () => {
  it("erzeugt ein gültiges 16:9-Projekt mit Titelfolie und fixiertem Design-Snapshot", () => {
    const r = createPresentation({ id: "p-neu", title: "  Mein Vortrag ", description: "Notiz", start: "title", pack });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const d = r.value;
    expect(d).toMatchObject({ id: "p-neu", title: "Mein Vortrag", description: "Notiz", size: { width: 1920, height: 1080 } });
    expect(d.designSnapshot.pack.version).toBe("1.0.0");
    expect(d.designSnapshot.pack).not.toBe(pack);
    expect(d.sections).toHaveLength(1);
    expect(d.scenes[0]).toMatchObject({ layoutRef: "title" });
    expect(d.scenes[0]!.elements[0]).toMatchObject({ type: "text", content: "Mein Vortrag" });
    expect(blockingDiagnostics(checkDesign(d))).toEqual([]);
  });

  it("unterstützt eine Inhaltsfolie als Start und bleibt anschließend bearbeitbar", () => {
    const r = createPresentation({ id: "p-x", title: "T", start: "content", pack });
    if (!r.ok) throw new Error("erwartet ok");
    expect(r.value.scenes[0]!.elements.map((e) => e.type)).toEqual(["text", "markdown"]);
    expect(r.value.description).toBeUndefined();
    const added = applyCommand(r.value, { type: "AddScene", sectionId: "section-1" });
    expect(added.ok).toBe(true);
  });

  it("lehnt leeren oder überlangen Titel, ungültige ID und unbekannte Vorlage ab", () => {
    expect(createPresentation({ id: "p", title: "   ", start: "title", pack }).diagnostics[0]?.code).toBe("new.badTitle");
    expect(createPresentation({ id: "p", title: "x".repeat(201), start: "title", pack }).ok).toBe(false);
    expect(createPresentation({ id: "ungültig id!", title: "T", start: "title", pack }).ok).toBe(false);
    const broken = { ...pack, templates: [] };
    expect(createPresentation({ id: "p", title: "T", start: "title", pack: broken }).diagnostics[0]?.code).toBe("cmd.unknownTemplate");
  });

  it("behandelt HTML im Titel als Text", () => {
    const r = createPresentation({ id: "p", title: "<img src=x onerror=alert(1)>", start: "title", pack });
    expect(r.ok && r.value.title).toBe("<img src=x onerror=alert(1)>");
  });
});
