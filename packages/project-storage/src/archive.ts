import { strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import type { AssetStore, Diagnostic, PresentationDocument, Result } from "@pps/model";
import { LIMITS, allAssetDescriptors, assetFileName, sha256Hex, sniffImageMime, validateDocument } from "@pps/model";

/**
 * Portables Projektarchiv `.hpres` (ADR-002): ZIP mit `manifest.json` und `assets/<id>.<ext>`.
 * Beim Laden wird jede Eingabe als unvertrauenswürdig behandelt (Q-05, P-05, A-07).
 */
export const ARCHIVE_FORMAT = "pps-project";
export const ARCHIVE_FORMAT_VERSION = 1;

export const MANIFEST = "manifest.json";
const ASSET_ENTRY = /^assets\/([A-Za-z0-9][A-Za-z0-9._-]{0,63})\.(png|jpg|webp|gif)$/;
const MAX_MANIFEST_BYTES = 20 * 1024 * 1024;
export const FIXED_MTIME = new Date(1980, 0, 1);

export interface LoadedProject {
  document: PresentationDocument;
  assets: AssetStore;
}

export class ArchiveRejected extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.code);
  }
}

export function reject(code: string, path: string, params?: Record<string, string | number>): ArchiveRejected {
  const d: Diagnostic = { code, severity: "error", path };
  if (params) d.params = params;
  return new ArchiveRejected(d);
}

/** Schreibt Dokument und Assets in ein Archiv. Prüft vorher, dass alle Assets vollständig und unverändert sind. */
export async function saveProject(document: PresentationDocument, assets: AssetStore): Promise<Result<Uint8Array>> {
  const diagnostics: Diagnostic[] = [];
  const files: Zippable = {};
  const manifest = { format: ARCHIVE_FORMAT, formatVersion: ARCHIVE_FORMAT_VERSION, document };
  files[MANIFEST] = strToU8(JSON.stringify(manifest, null, 2));
  for (const desc of allAssetDescriptors(document)) {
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

/** Gemeinsam mit dem Designpaket-Archiv genutzt (gleiche Limits und Eintrags-Allowlist). */
export function unpackSafely(data: Uint8Array): Record<string, Uint8Array> {
  if (data.byteLength > LIMITS.maxArchiveBytes) throw reject("archive.tooLarge", "$", { max: LIMITS.maxArchiveBytes });
  const seen = new Set<string>();
  let total = 0;
  try {
    return unzipSync(data, {
      filter(file) {
        const name = file.name;
        if (seen.has(name)) throw reject("archive.duplicateEntry", name);
        seen.add(name);
        if (seen.size > LIMITS.maxArchiveEntries) throw reject("archive.tooManyEntries", name, { max: LIMITS.maxArchiveEntries });
        // Leere Verzeichniseinträge (`zip -r` legt sie an) sind harmlos und werden ignoriert.
        if (name === "assets/" && file.originalSize === 0) return false;
        const isManifest = name === MANIFEST;
        if (!isManifest && !ASSET_ENTRY.test(name)) throw reject("archive.unexpectedEntry", name);
        const limit = isManifest ? MAX_MANIFEST_BYTES : LIMITS.maxAssetBytes;
        if (file.originalSize > limit) throw reject("archive.entryTooLarge", name, { max: limit });
        total += file.originalSize;
        if (total > LIMITS.maxUnpackedBytes) throw reject("archive.unpackedTooLarge", name, { max: LIMITS.maxUnpackedBytes });
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ArchiveRejected) throw e;
    throw reject("archive.unreadable", "$");
  }
}

/**
 * Liest ein Archiv vollständig in ein temporäres Ergebnis. Erst wenn alles gültig ist, wird es
 * zurückgegeben; das Aufrufende übernimmt es dann atomar (arc42 §6.5).
 */
export async function loadProject(data: Uint8Array): Promise<Result<LoadedProject>> {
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
    if (typeof manifest !== "object" || manifest === null || Array.isArray(manifest)) {
      throw reject("archive.badManifest", MANIFEST);
    }
    const m = manifest as Record<string, unknown>;
    if (m["format"] !== ARCHIVE_FORMAT) throw reject("archive.unknownFormat", MANIFEST);
    if (typeof m["formatVersion"] !== "number" || m["formatVersion"] > ARCHIVE_FORMAT_VERSION) {
      throw reject("archive.tooNew", MANIFEST);
    }
    if (m["formatVersion"] < 1) throw reject("archive.badManifest", MANIFEST);
    const validated = validateDocument(m["document"]);
    if (!validated.ok) return { ok: false, diagnostics: validated.diagnostics };
    const document = validated.value;

    const assets: AssetStore = new Map();
    const expected = new Set<string>();
    for (const desc of allAssetDescriptors(document)) {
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
    return { ok: true, value: { document, assets }, diagnostics: validated.diagnostics };
  } catch (e) {
    if (e instanceof ArchiveRejected) return { ok: false, diagnostics: [e.diagnostic] };
    throw e;
  }
}
