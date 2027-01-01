import { describe, expect, it } from "vitest";
import { strToU8, unzipSync, zipSync } from "fflate";
import { createExampleDesigns } from "@pps/examples";
import { createSampleProject } from "@pps/examples";
import { loadDesignPack, saveDesignPack } from "./design-archive";
import { saveProject } from "./archive";

const design = () => createExampleDesigns()[1]!;

async function packed() {
  const { pack, assets } = design();
  const saved = await saveDesignPack(pack, assets());
  if (!saved.ok) throw new Error(JSON.stringify(saved.diagnostics));
  return { pack, saved: saved.value };
}

describe("Designpaket-Archiv .hdesign (CD-01)", () => {
  it("Roundtrip aller Beispielpakete liefert Paket und Medien unverändert; Ausgabe ist deterministisch", async () => {
    for (const { pack, assets } of createExampleDesigns()) {
      const a = await saveDesignPack(pack, assets());
      const b = await saveDesignPack(pack, assets());
      if (!a.ok || !b.ok) throw new Error("save");
      expect(Buffer.from(a.value).equals(Buffer.from(b.value))).toBe(true);
      const loaded = await loadDesignPack(a.value);
      if (!loaded.ok) throw new Error(JSON.stringify(loaded.diagnostics));
      expect(loaded.value.pack).toEqual(pack);
      expect([...loaded.value.assets.keys()].sort()).toEqual(pack.assets.map((x) => x.id).sort());
    }
  });

  it("speichert nicht, wenn ein Medium fehlt oder verändert wurde", async () => {
    const { pack, assets } = design();
    expect((await saveDesignPack(pack, new Map())).ok).toBe(false);
    const changed = assets();
    const bytes = changed.get(pack.assets[0]!.id)!.slice();
    bytes[bytes.length - 20] = (bytes[bytes.length - 20]! + 1) % 256;
    changed.set(pack.assets[0]!.id, bytes);
    expect((await saveDesignPack(pack, changed)).ok).toBe(false);
  });

  it("lehnt ein Projektarchiv, beschädigte Medien und unerwartete Einträge ab", async () => {
    const { saved, pack } = await packed();
    const sample = createSampleProject();
    const project = await saveProject(sample.document, sample.assets);
    if (!project.ok) throw new Error("project");
    const wrongFormat = await loadDesignPack(project.value);
    expect(wrongFormat.ok).toBe(false);
    expect(wrongFormat.diagnostics[0]?.code).toBe("archive.unknownFormat");

    const files = unzipSync(saved);
    const assetName = Object.keys(files).find((n) => n.startsWith("assets/"))!;
    const tampered = { ...files, [assetName]: files[assetName]!.slice().fill(0, 30, 60) };
    const r1 = await loadDesignPack(zipSync(tampered));
    expect(r1.ok).toBe(false);

    const extra = await loadDesignPack(zipSync({ ...files, "assets/evil.png": strToU8("x") }));
    expect(extra.diagnostics[0]?.code).toBe("archive.unreferencedAsset");
    const traversal = await loadDesignPack(zipSync({ ...files, "../evil.png": strToU8("x") }));
    expect(traversal.diagnostics[0]?.code).toBe("archive.unexpectedEntry");
    expect((await loadDesignPack(new Uint8Array([1, 2, 3]))).diagnostics[0]?.code).toBe("archive.unreadable");
    expect(pack.assets.length).toBeGreaterThan(0);
  });

  it("akzeptiert ein von Hand mit `zip -r` gepacktes Archiv (leerer Verzeichniseintrag assets/)", async () => {
    const { saved } = await packed();
    const files = unzipSync(saved);
    const withDir = zipSync({ ...files, "assets/": new Uint8Array(0) });
    expect((await loadDesignPack(withDir)).ok).toBe(true);
    // Ein Verzeichniseintrag mit Inhalt oder anderem Namen bleibt unzulässig.
    expect((await loadDesignPack(zipSync({ ...files, "evil/": new Uint8Array(0) }))).ok).toBe(false);
  });

  it("lehnt ungültige Pakete, neuere Formatversionen und eingeschleuste Werte ab", async () => {
    const { saved } = await packed();
    const files = unzipSync(saved);
    const manifest = JSON.parse(new TextDecoder().decode(files["manifest.json"]!)) as { formatVersion: number; pack: { tokens: Record<string, string>; unknown?: string } };
    const rezip = (m: unknown) => zipSync({ ...files, "manifest.json": strToU8(JSON.stringify(m)) });

    expect((await loadDesignPack(rezip({ ...manifest, formatVersion: 2 }))).diagnostics[0]?.code).toBe("archive.tooNew");
    const css = structuredClone(manifest);
    css.pack.tokens["color.primary"] = "red; background:url(https://evil.example/x)";
    expect((await loadDesignPack(rezip(css))).diagnostics[0]?.code).toBe("design.badColor");
    const unknown = structuredClone(manifest);
    unknown.pack.unknown = "<script>";
    expect((await loadDesignPack(rezip(unknown))).diagnostics[0]?.code).toBe("model.unknownKey");
  });
});
