import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import { validatePlayerData } from "@pps/model";
import { buildExport } from "./export";
import { embedScriptText, escapeHtmlText, escapeJsonForHtml, renderHtml } from "./html";
import { buildPlayerData } from "./player-data";

const BUNDLE = "(function(){var a=1;})();";

function extractData(html: string): unknown {
  const m = /<script type="application\/json" id="pps-data">([\s\S]*?)<\/script>/.exec(html);
  if (!m?.[1]) throw new Error("keine Daten gefunden");
  return JSON.parse(m[1]);
}

describe("sichere Einbettung (Q-05, ADR-004)", () => {
  it("escaped problematische Zeichen in eingebettetem JSON", () => {
    const evil = { a: "</script><script>alert(1)</script>", b: "<!-- x -->", c: "&amp; \u2028 \u2029", d: "]]>" };
    const out = escapeJsonForHtml(JSON.stringify(evil));
    expect(out).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(out)).toEqual(evil);
  });

  it("verhindert Ausbruch über Titel, Texte und Tokenwerte im fertigen HTML", async () => {
    const { document, assets } = createSampleProject();
    document.title = '</title><script>alert("t")</script>';
    const scene = document.scenes[0]!;
    const el = scene.elements[0]!;
    if (el.type === "text") el.content = '</script><img src=x onerror=alert(1)>';
    const r = await buildExport(document, assets, BUNDLE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const html = r.value.html;
    // genau zwei Script-Elemente (Daten und Player) und kein eingeschleustes Element
    expect(html.match(/<script/g)).toHaveLength(2);
    expect(html.match(/<\/script>/g)).toHaveLength(2);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("<title>&lt;/title&gt;&lt;script&gt;");
    const data = extractData(html) as { document: { title: string; scenes: { elements: { content?: string }[] }[] } };
    expect(data.document.title).toBe(document.title);
    expect(data.document.scenes[0]!.elements[0]!.content).toBe("</script><img src=x onerror=alert(1)>");
    expect(validatePlayerData(data).ok).toBe(true);
  });

  it("escaped </script im Playercode und weist <!-- zurück", async () => {
    expect(embedScriptText('var s="</script><script>";')).toBe('var s="<\\/script><script>";');
    expect(embedScriptText("var a=1; // <!-- x")).toBeUndefined();
    const { document, assets } = createSampleProject();
    const data = buildPlayerData(document, assets);
    const bad = await renderHtml({ title: "x", css: "", playerBundle: "var a='<!--';", data });
    expect(bad.ok).toBe(false);
    const ok = await renderHtml({ title: "x", css: "", playerBundle: 'var s="</script>";', data });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.html.match(/<\/script>/g)).toHaveLength(2);
  });

  it("escapeHtmlText neutralisiert Sonderzeichen", () => {
    expect(escapeHtmlText(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  });
});

describe("HTML-Export (X-02, X-03, X-06, Q-01)", () => {
  it("erzeugt eine eigenständige Datei ohne externe Ressourcen und ohne Editorinhalte", async () => {
    const { document, assets } = createSampleProject();
    const r = await buildExport(document, assets, BUNDLE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const html = r.value.html;
    expect(html).toMatch(/^<!DOCTYPE html>/);
    // keine externen Ladeziele: weder src/href noch CSS-URLs außer data:
    expect(html).not.toMatch(/\b(?:src|href)=["'](?!data:|#)/i);
    expect(html).not.toMatch(/url\(\s*["']?https?:/i);
    expect(html).not.toMatch(/<(?:link|iframe|object|embed|base)\b/i);
    expect(html).toContain("default-src 'none'");
    expect(html).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    // Autorenmetadaten sind entfernt
    expect(html).not.toContain("rightsNote");
    expect(html).not.toContain("Platzhalterlogo ohne reales Vorbild");
    expect(html).not.toContain("Beispielprojekt des vertikalen Schnitts");
    expect(html).not.toContain("require-logo");
    expect(r.value.report.assetCount).toBe(2);
    expect(r.value.report.sizeBytes).toBeGreaterThan(10_000);
  });

  it("blockiert den Export bei fehlendem Pflichtlogo (CD-06, A-05)", async () => {
    const { document, assets } = createSampleProject();
    delete document.scenes[2]!.layoutRef;
    const r = await buildExport(document, assets, BUNDLE);
    expect(r.ok).toBe(false);
    expect(r.diagnostics.find((d) => d.severity === "error")).toMatchObject({
      code: "design.requiredElementMissing",
      ruleId: "require-logo",
      sceneId: document.scenes[2]!.id,
    });
  });

  it("Warnungen blockieren nicht, werden aber berichtet", async () => {
    const { document, assets } = createSampleProject();
    document.scenes[1]!.elements[0]!.rect = { x: 1500, y: 40, width: 300, height: 100 };
    const r = await buildExport(document, assets, BUNDLE);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.report.warnings.map((w) => w.code)).toContain("design.protectedZoneViolated");
  });

  it("meldet fehlende oder beschädigte Medien konkret statt kaputt zu exportieren", async () => {
    const a = createSampleProject();
    a.assets.delete("test-image");
    const r1 = await buildExport(a.document, a.assets, BUNDLE);
    expect(r1.ok).toBe(false);
    expect(r1.diagnostics[0]).toMatchObject({ code: "asset.missing", params: { assetId: "test-image" } });

    const b = createSampleProject();
    b.assets.set("brand-logo", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]));
    expect((await buildExport(b.document, b.assets, BUNDLE)).diagnostics[0]?.code).toBe("asset.corrupt");
  });

  it("Playerdaten sind eine unabhängige Kopie und lassen unverwendete Assets weg", () => {
    const { document, assets } = createSampleProject();
    document.assets.push({ id: "unused", name: "u.png", mime: "image/png", size: 8, sha256: "0".repeat(64) });
    assets.set("unused", new Uint8Array(8));
    const data = buildPlayerData(document, assets);
    expect(data.document.assets.map((a) => a.id)).toEqual(["test-image"]);
    expect(Object.keys(data.assetUrls).sort()).toEqual(["brand-logo", "test-image"]);
    expect(data.document).not.toBe(document);
    expect(document.assets).toHaveLength(2);
    expect(document.designSnapshot.pack.policies).toHaveLength(2);
  });

  it("Vorschau und Export lösen das Design identisch auf (Playerdaten sind gleich)", async () => {
    const { document, assets } = createSampleProject();
    const preview = buildPlayerData(document, assets);
    const exported = await buildExport(document, assets, BUNDLE);
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    expect(extractData(exported.value.html)).toEqual(JSON.parse(JSON.stringify(preview)));
  });
});
