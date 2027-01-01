import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import { sniffImageMime, validateDocument, validatePlayerData } from "./index";

function sample(mode: "slides" | "scroll" | "board" = "slides"): Record<string, unknown> {
  return JSON.parse(JSON.stringify(createSampleProject(mode).document)) as Record<string, unknown>;
}

describe("validateDocument", () => {
  it("akzeptiert das Beispielprojekt", () => {
    const r = validateDocument(sample());
    expect(r.ok).toBe(true);
  });

  it("lehnt eine ungültige Szenenreferenz sicher ab (P-05)", () => {
    const doc = sample() as { navigation: { instances: { sceneId: string }[] } };
    doc.navigation.instances[0]!.sceneId = "gibt-es-nicht";
    const r = validateDocument(doc);
    expect(r.ok).toBe(false);
    expect(r.diagnostics.map((d) => d.code)).toContain("ref.scene");
  });

  it("lehnt unbekannte Schlüssel ab, z. B. rohes HTML", () => {
    const doc = sample() as { scenes: Record<string, unknown>[] };
    doc.scenes[0]!["html"] = "<script>alert(1)</script>";
    const r = validateDocument(doc);
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]?.code).toBe("model.unknownKey");
  });

  it("lehnt NaN/Infinity und Werte außerhalb der Grenzen ab", () => {
    const doc = sample("board") as { navigation: { placements: { x: number }[] } };
    doc.navigation.placements[0]!.x = 1e12;
    expect(validateDocument(doc).ok).toBe(false);
    const doc2 = JSON.parse(JSON.stringify(sample("board")).replace('"scale":1}', '"scale":null}')) as unknown;
    expect(validateDocument(doc2).ok).toBe(false);
  });

  it("verlangt eine Navigation", () => {
    const none = sample() as Record<string, unknown>;
    delete none["navigation"];
    expect(validateDocument(none).diagnostics.map((d) => d.code)).toContain("model.missing");
    const legacy = sample() as Record<string, unknown>;
    legacy["sections"] = [];
    expect(validateDocument(legacy).diagnostics.map((d) => d.code)).toContain("model.unknownKey");
  });

  it("prüft den Token des Standard-Hintergrunds", () => {
    const ok = sample() as { background?: { token: string } };
    ok.background = { token: "color.surfaceAlt" };
    expect(validateDocument(ok).ok).toBe(true);
    ok.background = { token: "color.gibtsNicht" };
    expect(validateDocument(ok).diagnostics.map((d) => d.code)).toContain("ref.token");
  });

  it("lehnt zukünftige und ungültige Schemaversionen ab", () => {
    const newer = { ...sample(), schemaVersion: 2 };
    const r = validateDocument(newer);
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]?.code).toBe("schema.tooNew");
    expect(validateDocument({ ...sample(), schemaVersion: 0 }).ok).toBe(false);
    expect(validateDocument({ ...sample(), schemaVersion: "1" }).ok).toBe(false);
  });

  it("erkennt doppelte IDs und eine unvollständige Lesereihenfolge", () => {
    const doc = sample() as { scenes: { readingOrder: string[]; id: string }[] };
    doc.scenes[0]!.readingOrder.pop();
    expect(validateDocument(doc).diagnostics.map((d) => d.code)).toContain("ref.readingOrderMissing");
    const dup = sample() as { scenes: { id: string }[] };
    dup.scenes[1]!.id = dup.scenes[0]!.id;
    expect(validateDocument(dup).diagnostics.map((d) => d.code)).toContain("model.duplicateId");
  });

  it("verlangt Pfad-Referenzen auf vorhandene Fokuspunkte und konsistente Stationsreihenfolge", () => {
    const doc = sample("board") as { navigation: { path?: string[]; timeline?: { stations: { instanceId: string }[] } } };
    doc.navigation.path!.push("unbekannt");
    expect(validateDocument(doc).diagnostics.map((d) => d.code)).toContain("ref.focusPoint");
    const t = sample("scroll") as typeof doc;
    const st = t.navigation.timeline!.stations;
    [st[0]!.instanceId, st[1]!.instanceId] = [st[1]!.instanceId, st[0]!.instanceId];
    expect(validateDocument(t).diagnostics.map((d) => d.code)).toContain("ref.stationOrder");
  });

  it("verhindert CSS-Injektion über Tokenwerte", () => {
    const doc = sample() as { designSnapshot: { pack: { tokens: Record<string, string> } } };
    doc.designSnapshot.pack.tokens["color.primary"] = "red; background:url(https://evil.example/x)";
    const r = validateDocument(doc);
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]?.code).toBe("design.badColor");
    const doc2 = sample() as typeof doc;
    doc2.designSnapshot.pack.tokens["font.body"] = "x}</style><script>";
    expect(validateDocument(doc2).ok).toBe(false);
  });

  it("verlangt Alt-Text für nicht dekorative Bilder", () => {
    const doc = sample() as { scenes: { elements: { type: string; alt?: string }[] }[] };
    doc.scenes[0]!.elements.find((e) => e.type === "image")!.alt = "";
    expect(validateDocument(doc).ok).toBe(false);
  });
});

describe("validatePlayerData", () => {
  it("lehnt fremde URL-Schemata in Assets ab", () => {
    const doc = sample();
    const r = validatePlayerData({
      playerDataVersion: 1,
      document: doc,
      assetUrls: { "test-image": "https://evil.example/x.png" },
    });
    expect(r.ok).toBe(false);
  });
});

describe("sniffImageMime", () => {
  it("erkennt Rasterbilder und lehnt SVG/HTML ab (E-06)", () => {
    const enc = new TextEncoder();
    expect(sniffImageMime(enc.encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeUndefined();
    expect(sniffImageMime(enc.encode("<html><script>alert(1)</script>"))).toBeUndefined();
    expect(sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
  });

  it("prüft Formen: Enum, Token-Referenzen, Kontur und unbekannte Felder", () => {
    type El = Record<string, unknown>;
    const mk = (extra: El) => {
      const doc = sample() as { scenes: { elements: El[]; readingOrder: string[] }[] };
      const el = { id: "shape-x", type: "shape", rect: { x: 0, y: 0, width: 100, height: 100 }, zIndex: 9, shape: "rectangle", strokeWidth: 0, ...extra };
      doc.scenes[0]!.elements.push(el);
      doc.scenes[0]!.readingOrder.push("shape-x");
      return doc;
    };
    expect(validateDocument(mk({ fillToken: "color.surface", strokeToken: "color.text", strokeWidth: 4, alt: "Kasten" })).ok).toBe(true);
    expect(validateDocument(mk({ shape: "star" })).ok).toBe(false);
    expect(validateDocument(mk({ fillToken: "color.gibtEsNicht" })).ok).toBe(false);
    expect(validateDocument(mk({ strokeToken: "font.body" })).ok).toBe(false);
    expect(validateDocument(mk({ strokeWidth: 500 })).ok).toBe(false);
    expect(validateDocument(mk({ onclick: "x()" })).ok).toBe(false);
  });

  it("akzeptiert groupId an Elementen, lehnt ungültige IDs ab", () => {
    const doc = sample() as { scenes: { elements: Record<string, unknown>[] }[] };
    doc.scenes[0]!.elements[0]!["groupId"] = "grp-1";
    expect(validateDocument(doc).ok).toBe(true);
    doc.scenes[0]!.elements[0]!["groupId"] = "böse id!";
    expect(validateDocument(doc).ok).toBe(false);
  });
});
