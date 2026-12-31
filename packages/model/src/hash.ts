import type { AssetDescriptor, Diagnostic, Id, Result } from "./types";
import { LIMITS } from "./limits";
import { extensionForMime, sniffImageMime } from "./asset-sniff";
import { ID_PATTERN } from "./reader";

/** SHA-256 als Hex über die Web-Crypto-API (Browser und Node ≥ 20). */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Prüft importierte Bilddaten (Signatur, Größe) und erzeugt einen Descriptor.
 * SVG und andere aktive Formate werden abgelehnt (E-06).
 */
export async function describeImageAsset(id: Id, name: string, bytes: Uint8Array): Promise<Result<AssetDescriptor>> {
  const diagnostics: Diagnostic[] = [];
  if (!ID_PATTERN.test(id)) diagnostics.push({ code: "model.badId", severity: "error", path: "id" });
  if (bytes.byteLength === 0 || bytes.byteLength > LIMITS.maxAssetBytes) {
    diagnostics.push({
      code: "asset.badSize",
      severity: "error",
      path: name,
      params: { max: LIMITS.maxAssetBytes, actual: bytes.byteLength },
    });
  }
  const mime = sniffImageMime(bytes);
  if (!mime) diagnostics.push({ code: "asset.unsupportedFormat", severity: "error", path: name, params: { name } });
  if (diagnostics.length > 0 || !mime) return { ok: false, diagnostics };
  return {
    ok: true,
    value: { id, name: name.slice(0, 200), mime, size: bytes.byteLength, sha256: await sha256Hex(bytes) },
    diagnostics: [],
  };
}

export function assetFileName(a: Pick<AssetDescriptor, "id" | "mime">): string {
  return `${a.id}.${extensionForMime(a.mime)}`;
}
