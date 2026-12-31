import { describe, expect, it } from "vitest";
import { createExampleDesignPack, createSampleProject } from "@pps/examples";
import type { PresentationDocument } from "@pps/model";
import { blockingDiagnostics, checkDesign, instantiateTemplate, resolveSceneBackground, resolveTextStyle } from "./index";

function doc(): PresentationDocument {
  return structuredClone(createSampleProject().document);
}

describe("Tokenauflösung (CD-02)", () => {
  it("löst Rolle, Token und Elementüberschreibung in definierter Reihenfolge auf", () => {
    const pack = createExampleDesignPack();
    const heading = resolveTextStyle(pack, { textRole: "heading" });
    expect(heading).toMatchObject({ tag: "h2", color: "#176B52", fontSize: 64, fontFamily: "system-ui" });
    const overridden = resolveTextStyle(pack, { textRole: "heading", colorToken: "color.accent" });
    expect(overridden.color).toBe("#B4541A");
  });

  it("Primärfarbwechsel ändert alle nicht überschriebenen Elemente", () => {
    const green = createExampleDesignPack("1.0.0", "#176B52");
    const blue = createExampleDesignPack("1.0.1", "#1B4F9C");
    expect(resolveTextStyle(green, { textRole: "title" }).color).toBe("#176B52");
    expect(resolveTextStyle(blue, { textRole: "title" }).color).toBe("#1B4F9C");
    expect(resolveTextStyle(blue, { textRole: "body" }).color).toBe("#183241");
  });

  it("fällt bei unbekannter Rolle auf Systemvorgaben zurück", () => {
    const r = resolveTextStyle(createExampleDesignPack(), { textRole: "gibt-es-nicht" });
    expect(r).toMatchObject({ tag: "p", fontFamily: "system-ui", fontSize: 32, color: "#000000" });
  });

  it("verwendet für den Hintergrund das Surface-Token", () => {
    const d = doc();
    expect(resolveSceneBackground(d.designSnapshot.pack, d.scenes[0]!)).toBe("#FFFFFF");
  });
});

describe("Regelprüfung (CD-04, CD-06)", () => {
  it("meldet beim Beispielprojekt nichts Blockierendes", () => {
    expect(blockingDiagnostics(checkDesign(doc()))).toEqual([]);
  });

  it("blockiert, wenn das Pflichtlogo wirksam fehlt (Szene ohne Layout)", () => {
    const d = doc();
    delete d.scenes[0]!.layoutRef;
    const blocking = blockingDiagnostics(checkDesign(d));
    expect(blocking).toHaveLength(1);
    expect(blocking[0]).toMatchObject({ code: "design.requiredElementMissing", ruleId: "require-logo", sceneId: d.scenes[0]!.id });
  });

  it("meldet verletzte Schutzzonen nur als Warnung", () => {
    const d = doc();
    d.scenes[1]!.elements[0]!.rect = { x: 1500, y: 40, width: 300, height: 100 };
    const diags = checkDesign(d);
    const zone = diags.find((x) => x.code === "design.protectedZoneViolated");
    expect(zone?.severity).toBe("warning");
    expect(blockingDiagnostics(diags)).toEqual([]);
  });

  it("prüft Pflichtgestaltung je Navigationsmodus (CD-09)", () => {
    const d = doc();
    const content = d.designSnapshot.pack.templates.find((t) => t.id === "content")!;
    content.modes = ["slides"];
    const codes = checkDesign(d).map((x) => x.code);
    expect(codes).toContain("design.templateModeUnsupported");
  });

  it("blockiert nicht exportierbare Ressourcen (CD-10)", () => {
    const d = doc();
    d.assets[0]!.exportAllowed = false;
    expect(blockingDiagnostics(checkDesign(d)).map((x) => x.code)).toContain("asset.notExportable");
  });

  it("warnt bei fehlendem Rechtehinweis eines Designassets", () => {
    const d = doc();
    delete d.designSnapshot.pack.assets[0]!.rightsNote;
    expect(checkDesign(d).some((x) => x.code === "asset.rightsMissing" && x.severity === "warning")).toBe(true);
  });
});

describe("Design-Snapshot (CD-07)", () => {
  it("bleibt von einer neueren Paketfassung unberührt", () => {
    const d = doc();
    const v2 = createExampleDesignPack("2.0.0", "#000000");
    expect(v2.version).toBe("2.0.0");
    expect(resolveTextStyle(d.designSnapshot.pack, { textRole: "title" }).color).toBe("#176B52");
    expect(d.designSnapshot.pack.version).toBe("1.0.0");
  });
});

describe("Vorlagen (CD-03)", () => {
  it("instanziiert Platzhalter ohne feste Markenelemente", () => {
    const pack = createExampleDesignPack();
    const inst = instantiateTemplate(pack, "content")!;
    expect(inst.elements.map((e) => e.type)).toEqual(["text", "markdown"]);
    expect(inst.readingOrder).toHaveLength(2);
    expect(instantiateTemplate(pack, "unbekannt")).toBeUndefined();
  });
});
