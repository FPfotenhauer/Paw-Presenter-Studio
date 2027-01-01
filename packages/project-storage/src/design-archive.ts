import { strToU8, zipSync, type Zippable } from "fflate";
import type { AssetStore, DesignPack, Diagnostic, Result } from "@pps/model";
import { LIMITS, assetFileName, sha256Hex, sniffImageMime, validateDesignPack } from "@pps/model";
import { ArchiveRejected, FIXED_MTIME, MANIFEST, reject, unpackSafely } from "./archive";

/**
 * Portables Designpaket `.hdesign` (ADR-013): ZIP mit `manifest.json` und `assets/<id>.<ext>`,
 * gleiche Sicherheitsregeln wie das Projektarchiv. Ein Paket ist reines JSON plus Bilder, kein Code.
 */
export const DESIGN_ARCHIVE_FORMAT = "pps-design-pack";
export const DESIGN_ARCHIVE_FORMAT_VERSION = 1;

export interface LoadedDesignPack {
  pack: DesignPack;
  assets: AssetStore;
}

/** Schreibt ein Designpaket samt Assets; prüft vorher Vollständigkeit und Unverändertheit der Medien. */
export async function saveDesignPack(pack: DesignPack, assets: AssetStore): Promise<Result<Uint8Array>> {
  const diagnostics: Diagnostic[] = [];
  const files: Zippable = {};
  files[MANIFEST] = strToU8(JSON.stringify({ format: DESIGN_ARCHIVE_FORMAT, formatVersion: DESIGN_ARCHIVE_FORMAT_VERSION, pack }, null, 2));
  for (const desc of pack.assets) {
    const bytes = assets.get(desc.id);
    if (!bytes) {
      diagnostics.push({ code: "asset.missing", severity: "error", path: desc.id, params: { assetId: desc.id } });
      continue;
    }
    if (bytes.byteLength !== desc.size || (await sha256Hex(bytes)) !== desc.sha256) {
      diagnostics.push({ code: "asset.corrupt", severity: "error", path: desc.id, params: { assetId: desc.id } });
      continue;
    }
    files[`assets/${assetFileName(desc)}`] = [bytes, { level: 0, mtime: FIXED_MTIME }];
  }
  if (diagnostics.length > 0) return { ok: false, diagnostics };
  const zipped = zipSync(files, { mtime: FIXED_MTIME });
  if (zipped.byteLength > LIMITS.maxArchiveBytes) {
    return { ok: false, diagnostics: [{ code: "archive.tooLarge", severity: "error", path: "$" }] };
  }
  return { ok: true, value: zipped, diagnostics: [] };
}

/** Liest ein Designpaket vollständig in ein temporäres Ergebnis; nur ein vollständig gültiges Paket wird zurückgegeben. */
export async function loadDesignPack(data: Uint8Array): Promise<Result<LoadedDesignPack>> {
  try {
    const files = unpackSafely(data);
    const manifestBytes = files[MANIFEST];
    if (!manifestBytes) throw reject("archive.noManifest", MANIFEST);
    let manifest: unknown;
    try {
      manifest = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes));
    } catch {
      throw reject("archive.badManifest", MANIFEST);
    }
    if (typeof manifest !== "object" || manifest === null || Array.isArray(manifest)) throw reject("archive.badManifest", MANIFEST);
    const m = manifest as Record<string, unknown>;
    if (m["format"] !== DESIGN_ARCHIVE_FORMAT) throw reject("archive.unknownFormat", MANIFEST);
    if (typeof m["formatVersion"] !== "number" || !Number.isInteger(m["formatVersion"]) || m["formatVersion"] < 1) throw reject("archive.badManifest", MANIFEST);
    if (m["formatVersion"] > DESIGN_ARCHIVE_FORMAT_VERSION) throw reject("archive.tooNew", MANIFEST);
    const validated = validateDesignPack(m["pack"]);
    if (!validated.ok) return { ok: false, diagnostics: validated.diagnostics };
    const pack = validated.value;

    const assets: AssetStore = new Map();
    const expected = new Set<string>();
    for (const desc of pack.assets) {
      const name = `assets/${assetFileName(desc)}`;
      expected.add(name);
      const bytes = files[name];
      if (!bytes) throw reject("asset.missing", desc.id, { assetId: desc.id });
      if (bytes.byteLength !== desc.size) throw reject("asset.corrupt", desc.id, { assetId: desc.id });
      if (sniffImageMime(bytes) !== desc.mime) throw reject("asset.mimeMismatch", desc.id, { assetId: desc.id });
      if ((await sha256Hex(bytes)) !== desc.sha256) throw reject("asset.corrupt", desc.id, { assetId: desc.id });
      assets.set(desc.id, bytes);
    }
    for (const name of Object.keys(files)) {
      if (name !== MANIFEST && !expected.has(name)) throw reject("archive.unreferencedAsset", name);
    }
    return { ok: true, value: { pack, assets }, diagnostics: validated.diagnostics };
  } catch (e) {
    if (e instanceof ArchiveRejected) return { ok: false, diagnostics: [e.diagnostic] };
    throw e;
  }
}
