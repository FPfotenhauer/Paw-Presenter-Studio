import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { createSampleProject } from "@pps/examples";
import { sha256Hex } from "@pps/model";
import { loadProject, saveProject } from "./archive";

async function saved() {
  const { document, assets } = createSampleProject();
  const r = await saveProject(document, assets);
  if (!r.ok) throw new Error("Speichern fehlgeschlagen");
  return { document, assets, bytes: r.value };
}

describe("Projektarchiv (P-02, A-04)", () => {
  it("Roundtrip erhält Dokument, lokale Assets und fixierten Design-Snapshot", async () => {
    const { document, assets, bytes } = await saved();
    const loaded = await loadProject(bytes);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.value.document).toEqual(document);
    expect(loaded.value.document.designSnapshot.pack.version).toBe("1.0.0");
    for (const [id, data] of assets) {
      const got = loaded.value.assets.get(id)!;
      expect(await sha256Hex(got)).toBe(await sha256Hex(data));
    }
    expect(loaded.value.assets.size).toBe(2);
  });

  it("ist reproduzierbar (gleiche Eingabe, gleiche Bytes)", async () => {
    const a = await saved();
    const b = await saved();
    expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true);
  });

  it("lehnt Archive mit ungültiger Referenz ab, ohne etwas zu übernehmen", async () => {
    const { document, assets } = createSampleProject();
    const broken = structuredClone(document);
    (broken.sections[0] as { instances: { sceneId: string }[] }).instances[0]!.sceneId = "weg";
    const files: Record<string, Uint8Array> = { "manifest.json": strToU8(JSON.stringify({ format: "pps-project", formatVersion: 1, document: broken })) };
    for (const [id, data] of assets) files[`assets/${id}.png`] = data;
    const r = await loadProject(zipSync(files));
    expect(r.ok).toBe(false);
    expect(r.diagnostics.map((d) => d.code)).toContain("ref.scene");
  });

  it("lehnt unerwartete Pfade ab (Pfad-Traversal, absolute Pfade, fremde Dateien)", async () => {
    const { document } = createSampleProject();
    const manifest = strToU8(JSON.stringify({ format: "pps-project", formatVersion: 1, document }));
    for (const name of ["../evil.png", "/etc/passwd", "assets/../../x.png", "assets/a.svg", "readme.txt", "assets/sub/a.png"]) {
      const r = await loadProject(zipSync({ "manifest.json": manifest, [name]: strToU8("x") }));
      expect(r.ok, name).toBe(false);
      expect(r.diagnostics[0]?.code, name).toBe("archive.unexpectedEntry");
    }
  });

  it("lehnt eine Dekompressionsbombe über das Assetlimit ab", async () => {
    const { document } = createSampleProject();
    const big = new Uint8Array(31 * 1024 * 1024); // komprimiert winzig, entpackt über 30 MiB
    const r = await loadProject(zipSync({ "manifest.json": strToU8(JSON.stringify({ format: "pps-project", formatVersion: 1, document })), "assets/bomb.png": big }));
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]?.code).toBe("archive.entryTooLarge");
  });

  it("lehnt Nicht-ZIP, fehlendes Manifest, fremdes und zukünftiges Format ab", async () => {
    expect((await loadProject(strToU8("kein zip"))).diagnostics[0]?.code).toBe("archive.unreadable");
    expect((await loadProject(zipSync({ "x.txt": strToU8("a") }))).diagnostics[0]?.code).toBe("archive.unexpectedEntry");
    expect((await loadProject(zipSync({ "manifest.json": strToU8("{}") }))).diagnostics[0]?.code).toBe("archive.unknownFormat");
    expect((await loadProject(zipSync({ "manifest.json": strToU8("{kaputt") }))).diagnostics[0]?.code).toBe("archive.badManifest");
    const future = zipSync({ "manifest.json": strToU8(JSON.stringify({ format: "pps-project", formatVersion: 99 })) });
    expect((await loadProject(future)).diagnostics[0]?.code).toBe("archive.tooNew");
  });

  it("erkennt manipulierte, fehlende und überzählige Assets", async () => {
    const { document, assets } = createSampleProject();
    const manifest = strToU8(JSON.stringify({ format: "pps-project", formatVersion: 1, document }));
    const good = (): Record<string, Uint8Array> => {
      const f: Record<string, Uint8Array> = { "manifest.json": manifest };
      for (const [id, d] of assets) f[`assets/${id}.png`] = d;
      return f;
    };
    const tampered = good();
    const copy = new Uint8Array(tampered["assets/test-image.png"]!);
    copy[copy.length - 20] = (copy[copy.length - 20]! + 1) % 256;
    tampered["assets/test-image.png"] = copy;
    expect((await loadProject(zipSync(tampered))).diagnostics[0]?.code).toBe("asset.corrupt");

    const missing = good();
    delete missing["assets/brand-logo.png"];
    expect((await loadProject(zipSync(missing))).diagnostics[0]?.code).toBe("asset.missing");

    const extra = good();
    extra["assets/extra.png"] = assets.get("test-image")!;
    expect((await loadProject(zipSync(extra))).diagnostics[0]?.code).toBe("archive.unreferencedAsset");

    const svg = good();
    svg["assets/test-image.png"] = strToU8("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>");
    expect((await loadProject(zipSync(svg))).ok).toBe(false);
  });

  it("verweigert das Speichern bei fehlenden Assets", async () => {
    const { document } = createSampleProject();
    const r = await saveProject(document, new Map());
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]?.code).toBe("asset.missing");
  });
});
